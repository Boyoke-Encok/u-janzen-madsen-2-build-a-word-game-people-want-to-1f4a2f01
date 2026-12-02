// Browser self-test for Riddle Rain (Node stdlib only, CDP over WebSocket): serves game/,
// loads it in headless Chrome, captures the four screenshots from shots.json, then plays the
// real game with real keyboard events, steered by the shared autopilot, and checks the screens,
// the score and the console. Run: node test-browser.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { autopilot } from './game/src/pilot.js';

const here = dirname(fileURLToPath(import.meta.url));
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const PORT = 8091;
const DEBUG_PORT = 9333;
const SHOTS = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let failures = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : ` — ${detail}`}`);
  if (!ok) failures += 1;
}

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: here, stdio: 'ignore' });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  `--remote-debugging-port=${DEBUG_PORT}`, '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

async function waitFor(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  return false;
}

let ws;
let nextId = 1;
const pending = new Map();
const consoleErrors = [];
const failedRequests = [];
try {
  check('static server up', await waitFor(`http://127.0.0.1:${PORT}/`, 10000));
  check('chrome devtools up', await waitFor(`http://127.0.0.1:${DEBUG_PORT}/json/version`, 15000));
  const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    } else if (message.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(message.params.exceptionDetails.text + ' ' + (message.params.exceptionDetails.exception?.description ?? ''));
    } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      consoleErrors.push(message.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (message.method === 'Network.loadingFailed') {
      failedRequests.push(message.params.errorText);
    } else if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) {
      failedRequests.push(`${message.params.response.status} ${message.params.response.url}`);
    }
  };
  function send(method, params) {
    return new Promise((resolve) => {
      const id = nextId;
      nextId += 1;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params: params ?? {} }));
    });
  }
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.result.exceptionDetails) throw new Error(result.result.exceptionDetails.text);
    return result.result.result.value;
  }
  async function key(type, code, keyName, vk) {
    await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  }
  async function navigate(url) {
    await send('Page.navigate', { url });
    await sleep(400);
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  // ---- Screenshots ----
  for (const shot of SHOTS) {
    await navigate(`http://127.0.0.1:${PORT}/${shot.query}`);
    let ready = false;
    for (let index = 0; index < 100; index += 1) {
      ready = await evaluate('window.__shotReady === true');
      if (ready) break;
      await sleep(200);
    }
    check(`shot ${shot.name} ready`, ready);
    if (!ready) continue;
    const shotResult = await send('Page.captureScreenshot', { format: 'png' });
    const png = Buffer.from(shotResult.result.data, 'base64');
    const tmpPng = join(here, `.shot-${shot.name}.png`);
    writeFileSync(tmpPng, png);
    // Convert to JPEG with PIL, shrinking quality until it fits the 256 KiB cap.
    let quality = 85;
    let out = '';
    for (;;) {
      const { execFileSync } = await import('node:child_process');
      out = join(here, 'screenshots', shot.name);
      try {
        execFileSync('python3', ['-c',
          'import sys; from PIL import Image; '
          + `im = Image.open(sys.argv[1]).convert('RGB'); im.save(sys.argv[2], 'JPEG', quality=${quality})`,
          tmpPng, out], { stdio: 'ignore' });
      } catch {
        check(`shot ${shot.name} converts to JPEG`, false);
        break;
      }
      const { size } = await import('node:fs').then((fs) => fs.statSync(out));
      if (size <= 262144 || quality <= 50) {
        check(`shot ${shot.name} <= 256 KiB`, size <= 262144, `${size} bytes at quality ${quality}`);
        break;
      }
      quality -= 10;
    }
    const { execFileSync } = await import('node:child_process');
    const dims = execFileSync('python3', ['-c',
      'import sys; from PIL import Image; im = Image.open(sys.argv[1]); print(im.size[0], im.size[1])',
      out], { encoding: 'utf8' }).trim();
    const [w, h] = dims.split(' ').map(Number);
    check(`shot ${shot.name} dimensions`, Math.max(w, h) <= 1280 && Math.min(w, h) >= 480, `${w}x${h}`);
    const { unlinkSync } = await import('node:fs');
    unlinkSync(tmpPng);
  }

  // ---- Interactive play: real keyboard, real game loop ----
  await navigate(`http://127.0.0.1:${PORT}/?seed=7`);
  await sleep(800);
  let state = await evaluate('window.__gameState()');
  check('title screen on load', state.screen === 'title', `screen=${state.screen}`);
  const status0 = await evaluate("document.getElementById('status').textContent");
  check('title announced', /Riddle Rain/.test(status0), status0);

  await key('keyDown', 'Space', ' ', 32);
  await key('keyUp', 'Space', ' ', 32);
  await sleep(500);
  state = await evaluate('window.__gameState()');
  check('space starts the game', state.screen === 'play', `screen=${state.screen} round=${state.round} word=${state.word}`);

  // Pause and resume.
  await key('keyDown', 'KeyP', 'p', 80);
  await key('keyUp', 'KeyP', 'p', 80);
  await sleep(300);
  state = await evaluate('window.__gameState()');
  check('P pauses', state.screen === 'paused', `screen=${state.screen}`);
  await key('keyDown', 'KeyP', 'p', 80);
  await key('keyUp', 'KeyP', 'p', 80);
  await sleep(300);
  state = await evaluate('window.__gameState()');
  check('P resumes', state.screen === 'play', `screen=${state.screen}`);

  // Play with the autopilot through real keys until two words are solved or the game ends.
  let held = 0; // -1 left, 0 none, 1 right
  async function hold(direction) {
    if (direction === held) return;
    if (held === -1) await key('keyUp', 'ArrowLeft', 'ArrowLeft', 37);
    if (held === 1) await key('keyUp', 'ArrowRight', 'ArrowRight', 39);
    held = direction;
    if (held === -1) await key('keyDown', 'ArrowLeft', 'ArrowLeft', 37);
    if (held === 1) await key('keyDown', 'ArrowRight', 'ArrowRight', 39);
  }
  const playStart = Date.now();
  let solvedSeen = 0;
  let maxScore = 0;
  while (Date.now() - playStart < 100000) {
    state = await evaluate('window.__gameState()');
    if (state.over) break;
    if (state.screen === 'play') {
      solvedSeen = Math.max(solvedSeen, state.solved);
      maxScore = Math.max(maxScore, state.score);
      if (solvedSeen >= 2) break;
      const shim = {
        basket: { x: state.basketX, width: 170, height: 26, y: 640 },
        tiles: state.tiles.map((t) => ({ ...t, active: true, width: 112, height: 56 })),
        word: { syllables: state.syllables },
        caught: state.caught,
      };
      await hold(autopilot(shim, true));
    }
    await sleep(120);
  }
  await hold(0);
  state = await evaluate('window.__gameState()');
  check('keyboard play solves words', solvedSeen >= 2 || state.solved >= 2, `solved=${state.solved} score=${state.score} hearts=${state.hearts} over=${state.over}`);
  check('score grows in real play', maxScore > 0, `maxScore=${maxScore}`);

  // Restart from the game-over screen when the game ends, or check the end screen directly.
  if (state.over) {
    check('game-over screen shown', state.screen === 'over', `screen=${state.screen}`);
    await key('keyDown', 'Space', ' ', 32);
    await key('keyUp', 'Space', ' ', 32);
    await sleep(500);
    state = await evaluate('window.__gameState()');
    check('space restarts after game over', state.screen === 'play' && state.round === 1, `screen=${state.screen} round=${state.round}`);
  }

  check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  check('no failed requests', failedRequests.length === 0, failedRequests.join(' | ').slice(0, 300));
} catch (error) {
  console.log(`FAIL  browser test crashed — ${error.message}`);
  failures += 1;
} finally {
  try { ws?.close(); } catch { /* already closed */ }
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
}
console.log(failures === 0 ? 'ALL PASS' : `${failures} FAILURE(S)`);
process.exitCode = failures === 0 ? 0 : 1;
