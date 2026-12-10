// The seed's one quest: which of the three it is, where its mark lies, and the clue that tells
// the truth about that place. The clue names the target region's landmark, so a player who
// reads the panel can walk to the right reach without being told the answer outright.

import { pick, rint } from './rng.js';
import { REGION_NAMES } from './config.js';

/** The three quests a seed can set, each with its mark, its doing and its ending. */
export const QUESTS = [
  {
    kind: 'relic',
    title: 'Recover the Sunken Relic',
    mark: '*',
    doing: 'Lift the relic from where it lies',
    ended: 'The relic is yours; carry it to the wayshrine',
  },
  {
    kind: 'curse',
    title: 'Break the Long Curse',
    mark: '¤',
    doing: 'Smash the curse stone that binds the pass',
    ended: 'The curse is broken; return to the wayshrine',
  },
  {
    kind: 'beast',
    title: 'Drive Out the Beast',
    mark: 'B',
    doing: 'Put down the beast that hunts the high pass',
    ended: 'The beast is dead; return to the wayshrine',
  },
];

/**
 * The quest for a seed: one of the three, its mark placed in a deep region (4 to 9), and a
 * clue naming that region's landmark plus a bearing that matches its position in the pass.
 */
export function makeQuest(rng) {
  const quest = QUESTS[rint(rng, QUESTS.length)];
  const target = 4 + rint(rng, 6);
  const [regionName, landmark] = REGION_NAMES[target - 1];
  const bearings = ['low', 'low', 'mid', 'mid', 'high', 'high', 'high', 'high', 'highest'];
  const bearing = bearings[target - 1];
  const flavours = [
    `The ${landmark} knows where it lies`,
    `Ask at ${landmark}: the pass keeps its mark near`,
    `Follow the smoke to ${landmark}`,
  ];
  const clue = `${pick(rng, flavours)}: seek ${regionName}, the ${ordinal(target)} reach, ${bearing} in the pass.`;
  return { ...quest, targetRegion: target, regionName, landmark, clue };
}

/** "1st", "2nd", "3rd", "9th". */
export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
