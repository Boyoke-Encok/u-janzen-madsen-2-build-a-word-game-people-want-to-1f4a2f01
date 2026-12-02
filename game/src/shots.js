// The screenshot scenes behind ?shot=start|play|solved|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by the shared autopilot in
// pilot.js (good for play and solved, careless for end), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { EVENT_OVER, EVENT_SOLVED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot } from './pilot.js';
import { STEP } from './config.js';

const START_SECONDS = 6;
const PLAY_MAX_SECONDS = 45;
const END_LIMIT_SECONDS = 400;

/**
 * Set `world` to the named scene (start, play, solved or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'solved' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Play until a word is two syllables in and the feedback of the latest catch is still
    // fresh on screen: a round in progress, with the player's word and the game's reply. A
    // word that is finished outright does not count: its banner would steal the frame.
    const limit = PLAY_MAX_SECONDS / STEP;
    for (let index = 0; index < limit; index += 1) {
      world.step(STEP, autopilot(world.state, true), null, false);
      const fresh = world.state.feedback.some((item) => item.active && item.age < 0.5);
      if (world.state.caught >= 2 && fresh && !world.state.banner.active) break;
      if (world.state.over) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'solved') {
    // Play until a word is finished, then let the banner finish fading in (a few more steps),
    // so the frame holds the finished word at full strength.
    const limit = PLAY_MAX_SECONDS * 3 / STEP;
    for (let index = 0; index < limit; index += 1) {
      const events = world.step(STEP, autopilot(world.state, true), null, false);
      if (events & EVENT_SOLVED) {
        for (let extra = 0; extra < 8; extra += 1) world.step(STEP, autopilot(world.state, true), null, false);
        break;
      }
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // End: the careless pilot loses hearts until the game is over.
  const limit = END_LIMIT_SECONDS / STEP;
  for (let index = 0; index < limit; index += 1) {
    const events = world.step(STEP, autopilot(world.state, false), null, false);
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
