// The game's rules and state, with no drawing and no browser in it: the riddle of the round, the
// syllable tiles that rain down, the basket that catches them, the word they spell, the hearts,
// the clock and the score. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react (and play sounds) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.
import { BASKET, BANNER_TTL, FEEDBACK_TTL, FIELD, HEARTS, POINTS, ROUND_SECONDS, ROUNDS, TILE } from './config.js';
import { DECOYS, wordForRound } from './words.js';

export const EVENT_CATCH = 1;
export const EVENT_WRONG = 2;
export const EVENT_SOLVED = 4;
export const EVENT_TIMEOUT = 8;
export const EVENT_OVER = 16;
export const EVENT_HINT = 32;

const POOL_SIZE = 8;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const basket = { x: (FIELD.width - BASKET.width) / 2, y: BASKET.y, width: BASKET.width, height: BASKET.height };
  const tiles = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    tiles.push({ active: false, syllable: '', x: 0, y: 0, width: TILE.width, height: TILE.height, speed: 0 });
  }
  const feedback = [];
  for (let index = 0; index < 6; index += 1) {
    feedback.push({ active: false, text: '', color: '', x: 0, y: 0, age: 0 });
  }
  const state = {
    basket,
    tiles,
    feedback,
    banner: { active: false, text: '', sub: '', age: 0, word: null },
    round: 1,
    word: null,
    usedWords: new Set(),
    caught: 0,
    hearts: HEARTS,
    score: 0,
    combo: 0,
    bestCombo: 0,
    timeLeft: ROUND_SECONDS,
    elapsed: 0,
    spawnTimer: TILE.baseInterval,
    solved: 0,
    correct: 0,
    wrong: 0,
    hintUntil: -1,
    over: false,
    won: false,
    solvedWords: [],
  };

  /** The next syllable the word still needs, or '' when the word is complete. */
  function nextSyllable() {
    if (state.word === null || state.caught >= state.word.syllables.length) return '';
    return state.word.syllables[state.caught];
  }

  function showFeedback(text, color, x, y) {
    let slot = feedback.find((item) => !item.active);
    if (slot === undefined) slot = feedback[0];
    slot.active = true;
    slot.text = text;
    slot.color = color;
    slot.x = x;
    slot.y = y;
    slot.age = 0;
  }

  function showBanner(text, sub) {
    state.banner.active = true;
    state.banner.text = text;
    state.banner.sub = sub;
    state.banner.age = 0;
  }

  function startRound() {
    state.word = wordForRound(state.round, state.usedWords, random);
    state.usedWords.add(state.word.word);
    state.caught = 0;
    state.timeLeft = ROUND_SECONDS;
    state.spawnTimer = 0.6;
    state.hintUntil = -1;
    for (const tile of tiles) tile.active = false;
  }

  function endRound(solvedWord) {
    if (solvedWord) {
      state.solved += 1;
      state.solvedWords.push(state.word.word);
    }
    if (state.hearts <= 0 || state.round >= ROUNDS) {
      state.over = true;
      state.won = state.hearts > 0 && state.solved >= ROUNDS;
      return EVENT_OVER;
    }
    state.round += 1;
    startRound();
    return 0;
  }

  function loseHeart(reason) {
    state.hearts -= 1;
    state.combo = 0;
    showFeedback(reason, '#c0392b', basket.x + basket.width / 2, basket.y - 40);
    if (state.hearts <= 0) {
      state.over = true;
      state.won = false;
      return EVENT_OVER;
    }
    return 0;
  }

  function freeTile() {
    for (let index = 0; index < tiles.length; index += 1) {
      if (!tiles[index].active) return tiles[index];
    }
    return null;
  }

  function spawnTile() {
    const tile = freeTile();
    if (tile === null) return;
    const needed = nextSyllable();
    let syllable;
    if (needed !== '' && random() < 0.55) {
      syllable = needed;
    } else {
      const wordSyllables = state.word === null ? [] : state.word.syllables;
      do {
        syllable = DECOYS[Math.floor(random() * DECOYS.length)];
      } while (wordSyllables.includes(syllable));
    }
    tile.active = true;
    tile.syllable = syllable;
    tile.x = 60 + random() * (FIELD.width - 120 - tile.width);
    tile.y = -tile.height;
    tile.speed = TILE.baseSpeed + TILE.speedPerRound * (state.round - 1) + random() * TILE.speedJitter;
  }

  function reset() {
    basket.x = (FIELD.width - BASKET.width) / 2;
    for (const tile of tiles) tile.active = false;
    for (const item of feedback) item.active = false;
    state.banner.active = false;
    state.banner.word = null;
    state.round = 1;
    state.usedWords = new Set();
    state.caught = 0;
    state.hearts = HEARTS;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.elapsed = 0;
    state.solved = 0;
    state.correct = 0;
    state.wrong = 0;
    state.over = false;
    state.won = false;
    state.solvedWords = [];
    startRound();
  }

  /** Reveal the next syllable for a few seconds, at a points cost. */
  function hint() {
    if (state.over || state.word === null || nextSyllable() === '' || state.score < POINTS.hintCost) return 0;
    state.score -= POINTS.hintCost;
    state.hintUntil = state.elapsed + 2.5;
    return EVENT_HINT;
  }

  /**
   * Advance one fixed step. `direction` is -1, 0 or 1 from the keys; `mouseX` moves the basket
   * straight to a screen x (or null to leave it). `demo` runs the rain behind the title screen.
   */
  function step(dt, direction, mouseX, demo) {
    if (demo) {
      state.elapsed += dt;
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = TILE.baseInterval;
        const tile = freeTile();
        if (tile !== null) {
          tile.active = true;
          tile.syllable = DECOYS[Math.floor(random() * DECOYS.length)];
          tile.x = 60 + random() * (FIELD.width - 120 - tile.width);
          tile.y = -tile.height;
          tile.speed = TILE.baseSpeed + random() * TILE.speedJitter;
        }
      }
      for (const tile of tiles) {
        if (!tile.active) continue;
        tile.y += tile.speed * dt;
        if (tile.y > FIELD.height) tile.active = false;
      }
      return 0;
    }
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    state.timeLeft -= dt;

    if (mouseX !== null && mouseX !== undefined) {
      basket.x = Math.min(FIELD.width - basket.width, Math.max(0, mouseX - basket.width / 2));
    } else if (direction !== 0) {
      basket.x = Math.min(FIELD.width - basket.width, Math.max(0, basket.x + direction * BASKET.speed * dt));
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = Math.max(TILE.minInterval, TILE.baseInterval - TILE.intervalPerRound * (state.round - 1));
      let active = 0;
      for (const tile of tiles) if (tile.active) active += 1;
      if (active < TILE.maxActive) spawnTile();
    }

    for (const tile of tiles) {
      if (!tile.active) continue;
      tile.y += tile.speed * dt;
      if (tile.y > FIELD.height) {
        tile.active = false;
        continue;
      }
      if (tile.y + tile.height >= basket.y && tile.y < basket.y + basket.height && overlaps(tile, basket)) {
        tile.active = false;
        const needed = nextSyllable();
        if (tile.syllable === needed) {
          state.caught += 1;
          state.correct += 1;
          state.combo += 1;
          if (state.combo > state.bestCombo) state.bestCombo = state.combo;
          const points = POINTS.syllable * state.combo;
          state.score += points;
          events |= EVENT_CATCH;
          showFeedback(`+${points}  ${tile.syllable}!`, '#3d8b4f', basket.x + basket.width / 2, basket.y - 40);
          if (state.caught >= state.word.syllables.length) {
            const bonus = POINTS.word + POINTS.timeBonus * Math.ceil(state.timeLeft);
            state.score += bonus;
            events |= EVENT_SOLVED;
            state.banner.word = state.word;
            showBanner(`${state.word.word}!`, `Word complete  +${bonus} pts`);
            events |= endRound(true);
          }
        } else {
          state.wrong += 1;
          events |= EVENT_WRONG;
          events |= loseHeart('Wrong syllable!  -1 heart');
        }
        if (events & EVENT_OVER) return events;
      }
    }

    for (const item of feedback) {
      if (!item.active) continue;
      item.age += dt;
      item.y -= 12 * dt;
      if (item.age >= FEEDBACK_TTL) item.active = false;
    }
    if (state.banner.active) {
      state.banner.age += dt;
      if (state.banner.age >= BANNER_TTL) state.banner.active = false;
    }

    if (state.timeLeft <= 0 && !state.over) {
      events |= EVENT_TIMEOUT;
      events |= loseHeart("Time's up!  -1 heart");
      if (!(events & EVENT_OVER)) events |= endRound(false);
    }
    return events;
  }

  return { state, reset, step, hint, nextSyllable };
}
