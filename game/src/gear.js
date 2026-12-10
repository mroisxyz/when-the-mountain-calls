// The gear of the pass: each piece opens one kind of danger and, carried, changes how the
// player reads the mountain. Kept as data so the gate, the panel and the scenes share it.

/**
 * Each gear: its id, the short name and glyph the panel shows, where in the pass it is first
 * hidden (a region index), and what carrying it does. `opens` names the terrain or gate it
 * lets the player through; `boon` is the small extra it gives.
 */
export const GEAR = [
  {
    id: 'blade',
    name: 'Notched Blade',
    glyph: '/',
    region: 2,
    line: 'Attack +2: a foe falls in fewer turns.',
    opens: null,
  },
  {
    id: 'rope',
    name: 'Climber\'s Rope',
    glyph: 'R',
    region: 3,
    line: 'Cross the chasms (=) that cut the ravine.',
    opens: 'chasm',
  },
  {
    id: 'lamp',
    name: 'Tin Lamp',
    glyph: 'i',
    region: 4,
    line: 'See through the dark hollows beyond the Ice Gate.',
    opens: 'dark',
  },
  {
    id: 'ward',
    name: 'Ash Ward',
    glyph: 'o',
    region: 6,
    line: 'Walk the cursed mist (section sign) without bleeding.',
    opens: 'mist',
  },
  {
    id: 'axe',
    name: 'Ice Axe',
    glyph: 'T',
    region: 7,
    line: 'Climb the glacier peaks (^) to the summit horn.',
    opens: 'peak',
  },
];

/** The gear by id. */
export function gearById(id) {
  return GEAR.find((item) => item.id === id) ?? null;
}

/** The gear hidden in a region, if any. */
export function gearInRegion(region) {
  return GEAR.find((item) => item.region === region) ?? null;
}
