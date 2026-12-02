// Logic self-test for Riddle Rain (Node, no browser): plays the real rules forward with the
// same autopilot the screenshot scenes use, plus targeted checks for wrong catches, hints and
// the round clock. Run: node test-world.mjs
import { createRandom } from './game/src/random.js';
import { createWorld, EVENT_CATCH, EVENT_HINT, EVENT_OVER, EVENT_SOLVED, EVENT_WRONG } from './game/src/world.js';
import { autopilot } from './game/src/pilot.js';
import { STEP } from './game/src/config.js';

let failures = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : ` — ${detail}`}`);
  if (!ok) failures += 1;
}

function autopilotGood(state) {
  return autopilot(state, true);
}

// 1. A full game with the good pilot: all five riddles solvable, score grows, game ends.
{
  const world = createWorld(createRandom(7));
  world.reset();
  let events = 0;
  let steps = 0;
  const maxSteps = 5 * 45 * 4 * 60; // generous: 4x the total clock
  while (!world.state.over && steps < maxSteps) {
    events = world.step(STEP, autopilotGood(world.state), null, false);
    steps += 1;
  }
  check('full game ends', world.state.over, `steps=${steps} solved=${world.state.solved} score=${world.state.score} hearts=${world.state.hearts}`);
  check('full game solves words', world.state.solved >= 3, `solved=${world.state.solved} words=${world.state.solvedWords.join(',')}`);
  check('score positive', world.state.score > 0, `score=${world.state.score}`);
  check('correct catches counted', world.state.correct > 0, `correct=${world.state.correct}`);
}

// 2. Wrong catch: force a decoy tile onto the basket and check the heart loss.
{
  const world = createWorld(createRandom(11));
  world.reset();
  const state = world.state;
  const tile = state.tiles.find((t) => !t.active);
  tile.active = true;
  tile.syllable = 'ZZZ';
  tile.x = state.basket.x + 10;
  tile.y = state.basket.y - tile.height + 2;
  tile.speed = 100;
  const heartsBefore = state.hearts;
  const events = world.step(STEP, 0, null, false);
  check('wrong catch flagged', (events & EVENT_WRONG) !== 0);
  check('wrong catch costs a heart', state.hearts === heartsBefore - 1, `hearts ${heartsBefore} -> ${state.hearts}`);
  check('wrong catch counted', state.wrong === 1);
}

// 3. Hint: needs points, costs 15, reveals the next syllable.
{
  const world = createWorld(createRandom(13));
  world.reset();
  const state = world.state;
  state.score = 40;
  const events = world.hint();
  check('hint flagged', (events & EVENT_HINT) !== 0);
  check('hint costs 15', state.score === 25, `score=${state.score}`);
  check('hint reveals next syllable', state.hintUntil > state.elapsed && world.nextSyllable() !== '', `next=${world.nextSyllable()}`);
  const broke = createWorld(createRandom(13));
  broke.reset();
  check('hint refused when broke', broke.hint() === 0);
}

// 4. Timeout: park the basket at the edge with the clock nearly out.
{
  const world = createWorld(createRandom(17));
  world.reset();
  const state = world.state;
  state.timeLeft = 0.05;
  state.basket.x = 0;
  let events = 0;
  for (let index = 0; index < 10 && (events & 8) === 0; index += 1) {
    events |= world.step(STEP, 0, null, false);
  }
  check('timeout flagged', (events & 8) !== 0, `events=${events}`);
  check('timeout costs a heart', state.hearts === 2, `hearts=${state.hearts}`);
  check('timeout moves to round 2', state.round === 2, `round=${state.round}`);
}

// 5. Determinism: same seed, same autopilot, same final score twice.
{
  function run(seed) {
    const world = createWorld(createRandom(seed));
    world.reset();
    let steps = 0;
    while (!world.state.over && steps < 5 * 45 * 4 * 60) {
      world.step(STEP, autopilotGood(world.state), null, false);
      steps += 1;
    }
    return { score: world.state.score, solved: world.state.solved, correct: world.state.correct, wrong: world.state.wrong, words: world.state.solvedWords.join(',') };
  }
  const a = run(7);
  const b = run(7);
  check('deterministic full game', JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a));
}

console.log(failures === 0 ? 'ALL PASS' : `${failures} FAILURE(S)`);
process.exitCode = failures === 0 ? 0 : 1;
