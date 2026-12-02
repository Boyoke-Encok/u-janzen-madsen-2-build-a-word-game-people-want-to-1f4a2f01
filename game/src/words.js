// The word bank: every answer, its syllables in order, and the riddle that hides it. Words are
// grouped by how many syllables they break into, so early rounds are short and later ones long.
// Nothing here is copied from another game: the clues are written for this game.
export const WORDS = [
  // Two syllables: rounds 1-2.
  { word: 'GARDEN', syllables: ['GAR', 'DEN'], clue: 'Flowers grow here, and gardeners dig in the dirt.' },
  { word: 'RAINBOW', syllables: ['RAIN', 'BOW'], clue: 'Colours arched in the sky after the rain.' },
  { word: 'TURTLE', syllables: ['TUR', 'TLE'], clue: 'A slow walker that carries its house on its back.' },
  { word: 'PUZZLE', syllables: ['PUZ', 'ZLE'], clue: 'A jigsaw you solve piece by piece.' },
  { word: 'ROCKET', syllables: ['ROC', 'KET'], clue: 'It blasts off, roaring, toward the stars.' },
  { word: 'CASTLE', syllables: ['CAS', 'TLE'], clue: "A king's stone home, with towers and a moat." },
  { word: 'DRAGON', syllables: ['DRA', 'GON'], clue: 'It breathes fire and guards a pile of gold.' },
  { word: 'WIZARD', syllables: ['WIZ', 'ARD'], clue: 'Casts spells with a wand and a pointed hat.' },
  // Three syllables: rounds 3-4.
  { word: 'LIBRARY', syllables: ['LI', 'BRA', 'RY'], clue: 'A quiet house where books sleep on shelves.' },
  { word: 'ELEPHANT', syllables: ['EL', 'E', 'PHANT'], clue: 'The biggest land animal, with a trunk and big ears.' },
  { word: 'VOLCANO', syllables: ['VOL', 'CA', 'NO'], clue: 'A mountain that sometimes erupts in fire.' },
  { word: 'COMPUTER', syllables: ['COM', 'PU', 'TER'], clue: 'It thinks in ones and zeros and never sleeps.' },
  { word: 'MOUNTAIN', syllables: ['MOUN', 'TAIN'], clue: 'A giant hill that touches the clouds.' },
  { word: 'HOSPITAL', syllables: ['HOS', 'PI', 'TAL'], clue: 'Doctors and nurses work here to make you well.' },
  { word: 'CHOCOLATE', syllables: ['CHOC', 'O', 'LATE'], clue: 'A sweet brown treat that melts in your mouth.' },
  { word: 'BUTTERFLY', syllables: ['BUT', 'TER', 'FLY'], clue: "A caterpillar's colourful second life." },
  { word: 'KANGAROO', syllables: ['KAN', 'GA', 'ROO'], clue: 'An Australian jumper with a pocket for its baby.' },
  { word: 'TELEPHONE', syllables: ['TEL', 'E', 'PHONE'], clue: 'Speak into it to call a friend far away.' },
  // Four syllables: round 5.
  { word: 'ALLIGATOR', syllables: ['AL', 'LI', 'GA', 'TOR'], clue: 'A river reptile with a toothy grin.' },
  { word: 'HELICOPTER', syllables: ['HEL', 'I', 'COP', 'TER'], clue: 'It flies with spinning blades on top.' },
  { word: 'TELESCOPE', syllables: ['TEL', 'E', 'SCOPE'], clue: 'It brings faraway stars close to your eye.' },
  { word: 'ADVENTURE', syllables: ['AD', 'VEN', 'TURE'], clue: 'An exciting journey into the unknown.' },
  { word: 'STRAWBERRY', syllables: ['STRAW', 'BER', 'RY'], clue: 'A red, heart-shaped fruit of summer.' },
  { word: 'CATERPILLAR', syllables: ['CAT', 'ER', 'PIL', 'LAR'], clue: 'A crawling baby butterfly, munching leaves.' },
];

/** Syllables a falling tile can carry when it is not the one you need. */
export const DECOYS = [
  'BA', 'BE', 'BI', 'BO', 'BU', 'CA', 'CE', 'CI', 'CO', 'CU', 'DA', 'DE', 'DI', 'DO', 'DU',
  'FA', 'FE', 'FI', 'FO', 'FU', 'GA', 'GE', 'GI', 'GO', 'GU', 'HA', 'HE', 'HI', 'HO', 'HU',
  'JA', 'JE', 'JI', 'JO', 'JU', 'KA', 'KE', 'KI', 'KO', 'KU', 'LA', 'LE', 'LO', 'LU',
  'MA', 'ME', 'MI', 'MO', 'MU', 'NA', 'NE', 'NI', 'NO', 'NU', 'PA', 'PE', 'PI', 'PO', 'PU',
  'RA', 'RE', 'RI', 'RO', 'RU', 'SA', 'SE', 'SI', 'SO', 'SU', 'TA', 'TE', 'TI', 'TO', 'TU',
  'VA', 'VE', 'VI', 'VO', 'VU', 'WA', 'WE', 'WI', 'WO', 'WU', 'YA', 'YE', 'YI', 'YO', 'YU',
  'ZA', 'ZE', 'ZI', 'ZO', 'ZU', 'BLOP', 'ZEN', 'QUA', 'XO', 'SH', 'CH', 'TH', 'NG', 'SN',
  'GR', 'FL', 'BR', 'ST', 'PL', 'TR', 'DR', 'CL', 'FR', 'ZIG', 'WOB', 'NIX', 'YUM', 'JAX',
];

/** Pick the word for a round: 2 syllables early, 3 in the middle, 4 at the end. */
export function wordForRound(round, used, random) {
  const want = round <= 2 ? 2 : round <= 4 ? 3 : 4;
  const pool = WORDS.filter((entry) => entry.syllables.length === want && !used.has(entry.word));
  const list = pool.length > 0 ? pool : WORDS.filter((entry) => !used.has(entry.word));
  return list[Math.floor(random() * list.length)];
}
