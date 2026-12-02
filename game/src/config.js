// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const BASKET = {
  width: 170,
  height: 26,
  y: 640,
  speed: 640,
};

export const TILE = {
  width: 112,
  height: 56,
  baseSpeed: 150,
  speedPerRound: 22,
  speedJitter: 45,
  baseInterval: 1.15,
  intervalPerRound: 0.09,
  minInterval: 0.55,
  maxActive: 4,
};

/** Seconds on the clock for each riddle round. */
export const ROUND_SECONDS = 45;

/** Rounds in one full game, and the hearts a player starts with. */
export const ROUNDS = 5;
export const HEARTS = 3;

/** Points: each caught syllable, a finished word, and each second left on the clock. */
export const POINTS = { syllable: 10, word: 50, timeBonus: 5, hintCost: 15 };

/** How long a floating feedback message and a word-complete banner stay on screen. */
export const FEEDBACK_TTL = 1.4;
export const BANNER_TTL = 1.9;

export const PALETTE = {
  backdrop: '#f6eeda',
  paper: '#fff8e6',
  ink: '#2b2118',
  muted: '#7a6a52',
  teal: '#1f6f5c',
  tealDark: '#155647',
  amber: '#e8a33d',
  amberDark: '#b97d22',
  gold: '#f2c94c',
  green: '#3d8b4f',
  red: '#c0392b',
  sky: '#7fb3d5',
  panel: '#ffffff',
  slotEmpty: '#e3d5b3',
  shadow: 'rgba(43, 33, 24, 0.18)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'riddle-rain.best';
