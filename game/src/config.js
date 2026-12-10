// Every tuning number, glyph and colour of the game in one place, so the rules, the
// renderer and the screenshot scenes never disagree about a constant.

/** The map viewport, in character cells. One cell is one turn's step. */
export const MAP_W = 46;
export const MAP_H = 20;

/** How many regions the pass holds, and the region the wayshrine stands in. */
export const REGIONS = 9;
export const SHRINE_REGION = 1;

/** The player's starting kit and its caps. */
export const HERO = {
  hp: 20,
  maxHp: 20,
  stamina: 6,
  maxStamina: 6,
  atk: 2,
  potions: 1,
  sight: 4,
};

/** Tuning for the things that share the pass with you. */
export const FOE = {
  /** A foe notices you inside this many cells. */
  sense: 7,
  /** A pounce lands only when the foe is still next to you; guarding halves it. */
  pounceDamage: 4,
  /** Turns a foe spends winded after a pounce that missed. */
  windedTurns: 1,
};

/** Costs and payoffs of the player's actions. */
export const ACT = {
  guardStamina: 1,
  powerCost: 2,
  powerBonus: 3,
  potionHeal: 6,
  /** Stamina regained on a normal turn that is neither a power strike nor a guard. */
  breathStamina: 0,
};

/** How the pass changes once its quest is stirred (the return journey). */
export const AWAKE = {
  rubble: 3,
  cracks: 2,
  extraFoes: 1,
};

/** Colours are CSS classes defined in index.html. */
export const GLYPH = {
  rock: '#',
  floor: '.',
  peak: '^',
  stream: '~',
  chasm: '=',
  mist: '§',
  gate: '+',
  down: '>',
  up: '<',
  shrine: '&',
  relic: '*',
  curse: '¤',
  clue: '?',
  potion: '!',
  gold: '$',
  rubble: 'X',
  crack: ':',
  player: '@',
  wolf: 'w',
  goblin: 'g',
  snake: 's',
  boar: 'b',
  wraith: 'W',
  guardian: 'G',
  beast: 'B',
};

/** A glyph's colour class: what it looks like belongs to the renderer's palette. */
export function colourOf(ch) {
  switch (ch) {
    case GLYPH.player: return 'hero';
    case GLYPH.wolf:
    case GLYPH.goblin:
    case GLYPH.snake:
    case GLYPH.boar: return 'foe';
    case GLYPH.wraith:
    case GLYPH.guardian:
    case GLYPH.beast: return 'dread';
    case GLYPH.relic:
    case GLYPH.curse: return 'quest';
    case GLYPH.clue: return 'clue';
    case GLYPH.shrine: return 'shrine';
    case GLYPH.potion: return 'item';
    case GLYPH.gold: return 'gold';
    case GLYPH.down:
    case GLYPH.up: return 'gate';
    case GLYPH.chasm: return 'chasm';
    case GLYPH.mist: return 'mist';
    case GLYPH.peak: return 'peak';
    case GLYPH.stream: return 'stream';
    case GLYPH.rubble: return 'rubble';
    case GLYPH.crack: return 'crack';
    case GLYPH.floor: return 'floor';
    default: return 'rock';
  }
}

/** The nine reaches of the pass, in order, each with the landmark its clue may name. */
export const REGION_NAMES = [
  ['The Low Gate', 'the hanging shrine bell'],
  ['Pine Run', 'the split pine'],
  ['The Broken Ravine', 'the rope bridge cairns'],
  ['Ember Camp', 'the cold firepit'],
  ['The Hollow Dark', 'the well that answers'],
  ['The Ice Gate', 'the frozen waterfall'],
  ['Wind Cliffs', 'the eagle nests'],
  ['The Old Shrine Yard', 'the leaning stones'],
  ['The Summit Horn', 'the horn of the peak'],
];
