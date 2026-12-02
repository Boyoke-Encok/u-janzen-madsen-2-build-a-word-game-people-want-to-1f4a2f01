// The simple player that steers the basket: it is what the screenshot scenes use, and what the
// logic test plays the full game with. The good pilot moves under the lowest falling tile that
// carries the syllable the word needs next, and only in a direction no wrong tile is about to
// land in; the careless pilot parks at the left edge and never chases a tile, which is how a
// hurried player loses hearts on wrong catches and on the round clock.
import { BASKET, FIELD } from './config.js';

const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the pilot checks each way it could move: long enough that a
 * tile it dodges has passed the basket before the pilot chases a tile again. */
const HORIZON = 1.0;
const DIRECTIONS = [-1, 0, 1];

/** Seconds until a wrong tile lands in the basket if it moves in `direction`; Infinity if none does. */
function timeToWrongHit(state, direction, needed) {
  const basket = state.basket;
  for (let t = SAMPLE; t <= HORIZON; t += SAMPLE) {
    const x = Math.min(FIELD.width - basket.width, Math.max(0, basket.x + direction * BASKET.speed * t));
    for (const tile of state.tiles) {
      if (!tile.active || tile.syllable === needed) continue;
      const y = tile.y + tile.speed * t;
      if (y + tile.height >= basket.y && y < basket.y + basket.height
        && tile.x < x + basket.width && tile.x + tile.width > x) return t;
    }
  }
  return Infinity;
}

export function autopilot(state, good) {
  const basket = state.basket;
  const centre = basket.x + basket.width / 2;
  if (!good) return centre > 95 ? -1 : 0;
  const needed = state.word === null ? '' : state.word.syllables[state.caught];
  let target = null;
  for (const tile of state.tiles) {
    if (!tile.active || tile.syllable !== needed) continue;
    if (target === null || tile.y > target.y) target = tile;
  }
  // Chase only the lowest tile carrying the needed syllable, and only once it is close
  // enough to matter; until then the basket waits somewhere safe instead of parking under a
  // tile while decoys rain around it.
  const targetTime = target === null ? Infinity : (state.basket.y - (target.y + target.height)) / target.speed;
  const wantX = target === null || targetTime > 2 ? FIELD.width / 2 : target.x + target.width / 2;
  let best = 0;
  let bestHit = -1;
  let bestDistance = Infinity;
  for (const direction of DIRECTIONS) {
    const hit = timeToWrongHit(state, direction, needed);
    const endX = Math.min(FIELD.width - basket.width, Math.max(0, basket.x + direction * BASKET.speed * HORIZON)) + basket.width / 2;
    const distance = Math.abs(wantX - endX);
    // A direction no wrong tile reaches beats any other; among those, the closest to the tile.
    if (hit === Infinity && bestHit !== Infinity) {
      best = direction;
      bestHit = hit;
      bestDistance = distance;
    } else if (hit === Infinity && bestHit === Infinity && distance < bestDistance) {
      best = direction;
      bestDistance = distance;
    } else if (hit !== Infinity && bestHit !== Infinity && hit > bestHit) {
      best = direction;
      bestHit = hit;
      bestDistance = distance;
    }
  }
  if (bestHit === Infinity && Math.abs(wantX - centre) < 12) return 0;
  return best;
}
