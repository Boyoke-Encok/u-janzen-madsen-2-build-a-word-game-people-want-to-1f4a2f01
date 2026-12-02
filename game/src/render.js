// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// shapes and canvas text for the HUD, the riddle banner, the word slots, the basket and the
// panels. Text that holds a number is rebuilt only when the number changes, so a frame
// allocates nothing.
import { BASKET, FIELD, FONT, PALETTE, POINTS, ROUND_SECONDS, ROUNDS, TILE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SLOT_GAP = 14;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const roundLabel = cachedLabel('Riddle ');
  const bestLabel = cachedLabel('Best ');
  const timeLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, width, height, fill) {
    context.fillStyle = PALETTE.shadow;
    roundRect(context, x + 4, y + 5, width, height, 16);
    context.fill();
    context.fillStyle = fill ?? PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = '#e3d5b3';
    context.lineWidth = 2;
    context.stroke();
  }

  function hearts(state) {
    let label = '';
    for (let index = 0; index < 3; index += 1) label += index < state.hearts ? '♥' : '♡';
    return label;
  }

  function drawHeader(state, best) {
    context.fillStyle = PALETTE.tealDark;
    context.fillRect(0, 0, FIELD.width, 64);
    text('RIDDLE RAIN', 28, 42, 26, PALETTE.gold, 'left', '800 ');
    // While the solved-word banner is up, the header still names the round just solved.
    const shownRound = state.banner.active && state.banner.word && !state.over ? state.round - 1 : state.round;
    text(roundLabel(shownRound) + ` / ${ROUNDS}`, 300, 41, 22, '#f6eeda', 'left', '600 ');
    text(scoreLabel(state.score), 640, 41, 24, '#ffffff', 'center', '700 ');
    text(hearts(state), 1252, 42, 26, '#ff8a7a', 'right', '700 ');
    if (state.combo >= 2) {
      text(`COMBO x${state.combo}`, 1120, 41, 22, PALETTE.gold, 'right', '800 ');
    }
  }

  function drawRiddle(state) {
    panel(28, 78, FIELD.width - 56, 84, PALETTE.paper);
    // While the solved-word banner is up, the riddle card still shows the riddle just
    // solved, not the next round's: the frame must read as one moment, not two.
    const shownWord = state.banner.active && state.banner.word ? state.banner.word : state.word;
    const shownRound = state.banner.active && state.banner.word && !state.over ? state.round - 1 : state.round;
    text(`RIDDLE ${shownRound}  —  what word is this?`, 56, 108, 16, PALETTE.muted, 'left', '700 ');
    text(shownWord === null ? '' : shownWord.clue, 56, 142, 27, PALETTE.ink, 'left', '600 ');
    const fraction = Math.max(0, state.timeLeft / ROUND_SECONDS);
    context.fillStyle = '#e3d5b3';
    roundRect(context, 28, 172, FIELD.width - 56 - 110, 12, 6);
    context.fill();
    context.fillStyle = fraction > 0.5 ? PALETTE.green : fraction > 0.25 ? PALETTE.amber : PALETTE.red;
    roundRect(context, 28, 172, (FIELD.width - 56 - 110) * fraction, 12, 6);
    context.fill();
    text(timeLabel(Math.ceil(state.timeLeft)) + 's', 1252, 184, 16, PALETTE.ink, 'right', '700 ');
  }

  function drawSlots(state) {
    // While the solved-word banner is up, the slots show that word, all caught: the frame
    // must read as the word just solved, not as the next round's empty slots.
    const bannerWord = state.banner.active && state.banner.word ? state.banner.word : null;
    const word = bannerWord !== null ? bannerWord : state.word;
    if (word === null) return;
    const syllables = word.syllables;
    const caught = bannerWord !== null ? syllables.length : state.caught;
    const total = syllables.length * TILE.width + (syllables.length - 1) * SLOT_GAP;
    let x = (FIELD.width - total) / 2;
    const y = 520;
    const hintOn = state.elapsed < state.hintUntil;
    for (let index = 0; index < syllables.length; index += 1) {
      if (index < caught) {
        context.fillStyle = PALETTE.green;
        roundRect(context, x, y, TILE.width, TILE.height, 12);
        context.fill();
        text(syllables[index], x + TILE.width / 2, y + 38, 30, '#ffffff', 'center', '800 ');
      } else {
        context.strokeStyle = index === state.caught ? PALETTE.teal : PALETTE.slotEmpty;
        context.lineWidth = index === state.caught ? 3 : 2;
        context.setLineDash([8, 6]);
        roundRect(context, x, y, TILE.width, TILE.height, 12);
        context.stroke();
        context.setLineDash([]);
        if (index === caught) {
          if (hintOn) text(syllables[index], x + TILE.width / 2, y + 38, 30, PALETTE.teal, 'center', '800 ');
          else text('?', x + TILE.width / 2, y + 38, 30, PALETTE.muted, 'center', '700 ');
        }
      }
      x += TILE.width + SLOT_GAP;
    }
    text('Catch the syllables IN ORDER, left to right', FIELD.width / 2, y - 14, 16, PALETTE.muted, 'center', '600 ');
  }

  function drawTile(tile) {
    context.fillStyle = PALETTE.shadow;
    roundRect(context, tile.x + 3, tile.y + 4, tile.width, tile.height, 12);
    context.fill();
    context.fillStyle = PALETTE.amber;
    roundRect(context, tile.x, tile.y, tile.width, tile.height, 12);
    context.fill();
    context.strokeStyle = PALETTE.amberDark;
    context.lineWidth = 2;
    context.stroke();
    text(tile.syllable, tile.x + tile.width / 2, tile.y + 37, 28, PALETTE.ink, 'center', '800 ');
  }

  function drawBasket(state) {
    const basket = state.basket;
    context.fillStyle = PALETTE.shadow;
    roundRect(context, basket.x + 3, basket.y + 4, basket.width, basket.height, 10);
    context.fill();
    context.fillStyle = PALETTE.teal;
    roundRect(context, basket.x, basket.y, basket.width, basket.height, 10);
    context.fill();
    context.fillStyle = PALETTE.tealDark;
    context.fillRect(basket.x + 10, basket.y + 4, basket.width - 20, 5);
    text('◀  CATCH  ▶', basket.x + basket.width / 2, basket.y + 19, 13, '#ffffff', 'center', '700 ');
  }

  function drawFeedback(state) {
    // Stacked in a lane of their own, just under the word slots and clear of the basket, and
    // clamped inside the field so a message never runs off the left or right edge.
    let lane = 0;
    for (const item of state.feedback) {
      if (!item.active) continue;
      context.globalAlpha = Math.max(0, 1 - item.age / 1.4);
      const x = Math.min(Math.max(item.x, 210), FIELD.width - 210);
      text(item.text, x, item.y - lane * 30, 26, item.color, 'center', '800 ');
      context.globalAlpha = 1;
      lane += 1;
    }
  }

  function drawBanner(state) {
    if (!state.banner.active) return;
    const age = state.banner.age;
    context.globalAlpha = age < 0.08 ? age / 0.08 : age > 1.5 ? Math.max(0, (1.9 - age) / 0.4) : 1;
    panel(FIELD.width / 2 - 330, 280, 660, 130);
    text(state.banner.text, FIELD.width / 2, 335, 52, PALETTE.tealDark, 'center', '800 ');
    text(state.banner.sub, FIELD.width / 2, 378, 24, PALETTE.muted, 'center', '600 ');
    context.globalAlpha = 1;
  }

  function drawTitle(state, best) {
    for (const tile of state.tiles) {
      if (tile.active) drawTile(tile);
    }
    context.fillStyle = 'rgba(246, 238, 218, 0.88)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('RIDDLE RAIN', FIELD.width / 2, 118, 84, PALETTE.tealDark, 'center', '800 ');
    text('Catch the syllables. Solve the riddle. Spell the word.', FIELD.width / 2, 158, 26, PALETTE.ink, 'center', '600 ');

    panel(190, 190, 900, 330);
    text('HOW TO PLAY', 230, 232, 24, PALETTE.tealDark, 'left', '800 ');
    const rules = [
      '1.  Read the riddle at the top — it hides one word.',
      '2.  Syllable tiles rain down. Catch them IN ORDER with your basket.',
      `3.  Right syllable: +${POINTS.syllable} pts (combos pay more). Wrong one: −1 heart.`,
      '4.  Spell the whole word before the clock runs out for a bonus.',
      `5.  Five riddles, three hearts. H reveals the next syllable (−${POINTS.hintCost} pts).`,
    ];
    for (let index = 0; index < rules.length; index += 1) {
      text(rules[index], 230, 272 + index * 34, 21, PALETTE.ink, 'left');
    }
    text('THE TWIST: you never type a letter — you catch the word’s syllables as they fall,', 230, 462, 20, PALETTE.teal, 'left', '700 ');
    text('in order, while decoy syllables rain down with them.', 230, 488, 20, PALETTE.teal, 'left', '700 ');

    text('CONTROLS:  ← → or A / D or mouse — move basket   •   H — hint   •   P — pause', FIELD.width / 2, 560, 20, PALETTE.muted, 'center', '600 ');
    text('Press SPACE or click to play', FIELD.width / 2, 612, 30, PALETTE.tealDark, 'center', '800 ');
    if (best > 0) text(bestLabel(best), FIELD.width / 2, 652, 20, PALETTE.muted, 'center', '600 ');
  }

  function drawOver(state, best) {
    context.fillStyle = 'rgba(43, 33, 24, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(290, 110, 700, 500);
    const won = state.won;
    text(won ? 'YOU DID IT!' : 'GAME OVER', FIELD.width / 2, 190, 56, won ? PALETTE.green : PALETTE.red, 'center', '800 ');
    text(won ? 'All five riddles solved!' : `${state.solved} of ${ROUNDS} riddles solved`, FIELD.width / 2, 232, 24, PALETTE.ink, 'center', '600 ');
    text(`Score  ${state.score}`, FIELD.width / 2, 300, 44, PALETTE.tealDark, 'center', '800 ');
    text(bestLabel(best), FIELD.width / 2, 338, 20, PALETTE.muted, 'center', '600 ');
    const words = state.solvedWords.length > 0 ? state.solvedWords.join('  •  ') : '—';
    text('Words you spelled:', FIELD.width / 2, 392, 20, PALETTE.muted, 'center', '700 ');
    text(words, FIELD.width / 2, 426, 24, PALETTE.ink, 'center', '700 ');
    text(`Right catches ${state.correct}   •   Wrong catches ${state.wrong}   •   Best combo x${state.bestCombo}`, FIELD.width / 2, 480, 20, PALETTE.muted, 'center', '600 ');
    text('Press SPACE or click to play again', FIELD.width / 2, 552, 26, PALETTE.tealDark, 'center', '800 ');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(43, 33, 24, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 260, 270, 520, 160);
    text('PAUSED', FIELD.width / 2, 335, 48, PALETTE.tealDark, 'center', '800 ');
    text('Press P or SPACE to keep playing', FIELD.width / 2, 382, 22, PALETTE.muted, 'center', '600 ');
  }

  function draw(state, screen, best) {
    resize();
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHeader(state, best);
    drawRiddle(state);
    // Tiles fall from behind the riddle card: they only show below the timer bar, never on
    // top of the riddle or the clock.
    context.save();
    context.beginPath();
    context.rect(0, 195, FIELD.width, FIELD.height - 195);
    context.clip();
    for (const tile of state.tiles) {
      if (tile.active) drawTile(tile);
    }
    context.restore();
    drawSlots(state);
    drawBasket(state);
    drawFeedback(state);
    drawBanner(state);
    text('← → / mouse: move    H: hint (−15)    P: pause', FIELD.width / 2, 700, 16, PALETTE.muted, 'center', '600 ');
    if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw };
}
