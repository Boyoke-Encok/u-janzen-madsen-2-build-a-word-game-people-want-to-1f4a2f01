// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the word order and the falling pattern. ?shot=start|play|solved|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, HEARTS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CATCH, EVENT_HINT, EVENT_OVER, EVENT_SOLVED, EVENT_TIMEOUT, EVENT_WRONG } from './world.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** A small summary of the live game, for tests and for the screenshot driver. */
window.__gameState = function gameState() {
  const state = world.state;
  return {
    screen: window.__screen ?? 'title',
    round: state.round,
    word: state.word === null ? null : state.word.word,
    clue: state.word === null ? null : state.word.clue,
    caught: state.caught,
    syllables: state.word === null ? [] : state.word.syllables,
    hearts: state.hearts,
    score: state.score,
    combo: state.combo,
    timeLeft: state.timeLeft,
    solved: state.solved,
    over: state.over,
    won: state.won,
    basketX: state.basket.x,
    tiles: state.tiles.filter((tile) => tile.active).map((tile) => ({ syllable: tile.syllable, x: tile.x, y: tile.y, speed: tile.speed })),
  };
};

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each catch.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Riddle 1 of 5. ${HEARTS} hearts.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(world.state.won ? `You did it! Score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_HINT && screen === SCREEN_PLAY) {
      const events = world.hint();
      if (events & EVENT_HINT) announce('Hint: the next syllable is shown.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, null, true);
      return;
    }
    const events = world.step(STEP, input.direction(), input.mouseX(), false);
    if (events & EVENT_CATCH) audio.catch();
    if (events & EVENT_WRONG) audio.wrong();
    if (events & EVENT_SOLVED) {
      audio.solved();
      announce(`Word complete: ${world.state.solvedWords[world.state.solvedWords.length - 1] ?? ''}. Score ${world.state.score}.`);
    }
    if (events & EVENT_TIMEOUT) audio.timeout();
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_WRONG) announce(world.state.hearts === 1 ? 'Wrong syllable. 1 heart left.' : `Wrong syllable. ${world.state.hearts} hearts left.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    window.__screen = screen;
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting tiles fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Riddle Rain. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
