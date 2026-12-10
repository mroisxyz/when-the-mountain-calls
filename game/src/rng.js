// Seeded randomness: a seed string hashes to a 32-bit number and mulberry32 turns it into a
// repeatable stream. The same seed always rebuilds the same pass, foe placements and clues.

/** FNV-1a, 32-bit: a short seed string ("fox", "7", "ashen-owl") to a stable number. */
export function hashSeed(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: a tiny, fast, deterministic generator returning floats in [0, 1). */
export function makeRng(seedNumber) {
  let state = seedNumber >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n). */
export function rint(rng, n) {
  return Math.floor(rng() * n);
}

/** An integer in [lo, hi], both ends included. */
export function rrange(rng, lo, hi) {
  return lo + rint(rng, hi - lo + 1);
}

/** One element of a non-empty array. */
export function pick(rng, items) {
  return items[rint(rng, items.length)];
}

/** Fisher-Yates, in place, returning the same array. */
export function shuffle(rng, items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const other = rint(rng, index + 1);
    const held = items[index];
    items[index] = items[other];
    items[other] = held;
  }
  return items;
}

/** A readable seed like "frost-lark-142" for when the player did not type one. */
export function randomSeedName() {
  const first = ['frost', 'ashen', 'quiet', 'amber', 'iron', 'hollow', 'wild', 'grey', 'ember', 'pale'];
  const second = ['lark', 'wolf', 'pine', 'bell', 'stone', 'hawk', 'moss', 'peak', 'fern', 'rune'];
  const rng = makeRng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
  return `${pick(rng, first)}-${pick(rng, second)}-${rint(rng, 900) + 100}`;
}
