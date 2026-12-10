// Combat data and pure helpers: what each foe is, what it means to do next turn, and how much
// a blow costs. Nothing here touches the map or the DOM; turn.js applies these to the world.

/** The creatures of the pass, by kind: stats and the pattern their intents cycle through. */
export const FOES = {
  goblin: { name: 'Pass Goblin', glyph: 'g', hp: 3, atk: 1, pattern: ['strike', 'strike'] },
  wolf: { name: 'Frost Wolf', glyph: 'w', hp: 4, atk: 1, pattern: ['strike', 'pounce'] },
  snake: { name: 'Rock Adder', glyph: 's', hp: 2, atk: 1, pattern: ['bite', 'pounce', 'bite'] },
  boar: { name: 'Tusk Boar', glyph: 'b', hp: 5, atk: 2, pattern: ['strike', 'charge'] },
  wraith: { name: 'Mist Wraith', glyph: 'W', hp: 6, atk: 2, pattern: ['drain', 'strike'] },
  guardian: { name: 'Stone Guardian', glyph: 'G', hp: 8, atk: 2, pattern: ['slam', 'strike'] },
  beast: { name: 'The Mountain Beast', glyph: 'B', hp: 10, atk: 3, pattern: ['strike', 'maul', 'strike'] },
};

/** Intents that hit harder than the foe's plain attack, and how. */
const HEAVY = {
  pounce: { extra: 3, verb: 'pounces' },
  charge: { extra: 1, verb: 'charges' },
  slam: { extra: 1, verb: 'slams' },
  maul: { extra: 2, verb: 'mauls' },
  drain: { extra: 1, verb: 'drains' },
};

/** Intents that only wind up: no damage this turn. */
const TELEGRAPH = {
  snarl: 'snarls and circles',
  coil: 'coils to strike',
  roar: 'roars',
};

/** The damage a foe's current intent deals if it lands; 0 for a wind-up. */
export function intentDamage(foe) {
  if (TELEGRAPH[foe.intent]) return 0;
  return foe.atk + (HEAVY[foe.intent]?.extra ?? 0);
}

/** One line for the panel: what this foe will try on its next turn. */
export function describeIntent(foe) {
  if (foe.winded > 0) return `${foe.name} is winded (no attack next).`;
  if (TELEGRAPH[foe.intent]) return `${foe.name} ${TELEGRAPH[foe.intent]}.`;
  const verb = HEAVY[foe.intent]?.verb ?? 'strikes';
  return `${foe.name} will ${verb} for ${intentDamage(foe)}.`;
}

/** What the foe actually did: its intent's verb, for the log. */
export function intentVerb(foe) {
  if (TELEGRAPH[foe.intent]) return TELEGRAPH[foe.intent];
  return HEAVY[foe.intent]?.verb ?? 'strikes';
}

/** Move a foe's intent one step along its pattern. */
export function advanceIntent(foe) {
  foe.step += 1;
  foe.intent = foe.pattern[foe.step % foe.pattern.length];
}

/** Whether an intent is a leap that misses when the player is one step away. */
export function isLeap(foe) {
  return foe.intent === 'pounce';
}
