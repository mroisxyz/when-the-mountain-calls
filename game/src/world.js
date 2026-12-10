// The mountain pass: nine connected regions generated from one seed, each a small ASCII map
// of rooms and corridors, joined by gateways. It owns the world's state (which region you
// stand in, what you carry, whether the pass is awake) and the rules for what terrain lets
// you through; turn.js decides what happens when you act.

import {
  AWAKE, GLYPH, HERO, MAP_H, MAP_W, REGIONS, REGION_NAMES, SHRINE_REGION,
} from './config.js';
import { gearInRegion } from './gear.js';
import { makeQuest } from './quest.js';
import { makeRng, pick, rint, rrange, shuffle, hashSeed } from './rng.js';
import { FOES } from './combat.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Two extra wind paths joining distant regions, so the pass is a web and not one corridor. */
const WIND_PATHS = [[3, 6], [5, 8]];

/** The gear a gateway into a region demands, by destination region. */
const GATE_NEEDS = { 4: 'rope', 6: 'lamp', 8: 'ward', 9: 'axe' };

function inside(x, y) {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

function overlaps(a, b, pad) {
  return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
}

function carveRect(grid, room) {
  for (let y = room.y; y < room.y + room.h; y += 1) {
    for (let x = room.x; x < room.x + room.w; x += 1) grid[y][x] = GLYPH.floor;
  }
}

function carveCorridor(grid, ax, ay, bx, by) {
  let x = ax;
  let y = ay;
  while (x !== bx) {
    grid[y][x] = GLYPH.floor;
    x += Math.sign(bx - x);
  }
  while (y !== by) {
    grid[y][x] = GLYPH.floor;
    y += Math.sign(by - y);
  }
  grid[y][x] = GLYPH.floor;
}

/** Cells reachable from (sx, sy), four ways, where `passable(x, y)` holds. */
function reachable(grid, sx, sy, passable) {
  const seen = new Set([sy * MAP_W + sx]);
  const queue = [[sx, sy]];
  while (queue.length > 0) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const id = ny * MAP_W + nx;
      if (!inside(nx, ny) || seen.has(id) || !passable(nx, ny)) continue;
      seen.add(id);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

function floorOpen(grid) {
  return (x, y) => grid[y][x] !== GLYPH.rock;
}

/**
 * The strictest reading of a cell for connectivity checks: anything that can ever refuse a
 * step (rock, stream, chasm, peak, rubble) counts as closed, so a placement can never seal a
 * target off even for a player who lacks the gear that would open it.
 */
function surelyOpen(grid) {
  return (x, y) => ![GLYPH.rock, GLYPH.stream, GLYPH.chasm, GLYPH.peak, GLYPH.rubble].includes(grid[y][x]);
}

function isFloor(grid, x, y) {
  return grid[y][x] === GLYPH.floor;
}

/** Every floor cell of a region, shuffled, so placements are seeded but not in reading order. */
function floorCells(region) {
  const cells = [];
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) if (isFloor(region.grid, x, y)) cells.push([x, y]);
  }
  return cells;
}

function occupied(region, x, y) {
  if (region.foes.some((foe) => foe.x === x && foe.y === y)) return true;
  if (region.items.some((item) => item.x === x && item.y === y)) return true;
  if (region.shrine && region.shrine.x === x && region.shrine.y === y) return true;
  if (region.mark && region.mark.x === x && region.mark.y === y) return true;
  if (region.gateways.some((gate) => gate.x === x && gate.y === y)) return true;
  return false;
}

/** A free floor cell (shuffled list given), or null. */
function takeCell(region, cells, near) {
  for (let index = 0; index < cells.length; index += 1) {
    const [x, y] = cells[index];
    if (occupied(region, x, y)) continue;
    if (near && Math.abs(x - near.x) + Math.abs(y - near.y) > near.radius) continue;
    cells.splice(index, 1);
    return { x, y };
  }
  return null;
}

/** Carve one region's rooms and corridors, returning its rooms and the entrance/exit cells. */
function carveRegion(rng) {
  const grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(GLYPH.rock));
  const rooms = [];
  for (let attempt = 0; attempt < 90 && rooms.length < 6; attempt += 1) {
    const room = { x: rrange(rng, 1, MAP_W - 12), y: rrange(rng, 1, MAP_H - 7), w: rrange(rng, 5, 10), h: rrange(rng, 3, 5) };
    if (rooms.some((other) => overlaps(room, other, 1))) continue;
    rooms.push(room);
  }
  rooms.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  for (const room of rooms) carveRect(grid, room);
  for (let index = 1; index < rooms.length; index += 1) {
    const a = rooms[index - 1];
    const b = rooms[index];
    carveCorridor(grid, Math.floor(a.x + a.w / 2), Math.floor(a.y + a.h / 2), Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2));
  }
  // A couple of loops so the map is not one path.
  for (let index = 0; index < 2 && rooms.length > 3; index += 1) {
    const a = rooms[rint(rng, rooms.length)];
    const b = rooms[rint(rng, rooms.length)];
    carveCorridor(grid, Math.floor(a.x + a.w / 2), Math.floor(a.y + a.h / 2), Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2));
  }
  return { grid, rooms };
}

/** The room farthest (by wall distance) from the entrance room, so the pass crosses the map. */
function farthestRoom(rooms, from) {
  let best = rooms[0];
  let bestDistance = -1;
  for (const room of rooms) {
    const distance = Math.abs(room.x - from.x) + Math.abs(room.y - from.y);
    if (distance > bestDistance) {
      bestDistance = distance;
      best = room;
    }
  }
  return best;
}

function roomCell(room) {
  return { x: Math.floor(room.x + room.w / 2), y: Math.floor(room.y + room.h / 2) };
}

/** The foes that belong to a region, by its depth. */
function foeKinds(index) {
  if (index <= 2) return ['goblin', 'goblin', 'wolf'];
  if (index <= 4) return ['goblin', 'wolf', 'snake', 'wolf'];
  if (index <= 6) return ['wolf', 'snake', 'boar', 'wraith'];
  if (index <= 8) return ['boar', 'wraith', 'wraith', 'wolf'];
  return ['wraith', 'boar', 'guardian', 'wraith'];
}

let foeSerial = 0;

/** A foe record from its kind, placed at (x, y). */
export function makeFoe(kind, x, y) {
  const def = FOES[kind];
  foeSerial += 1;
  return {
    id: foeSerial,
    kind,
    name: def.name,
    glyph: def.glyph,
    hp: def.hp,
    maxHp: def.hp,
    atk: def.atk,
    pattern: def.pattern,
    step: 0,
    intent: def.pattern[0],
    charging: false,
    winded: 0,
    x,
    y,
  };
}

/** Terrain the region is dressed with, after everything is placed, never cutting a target off. */
function dressTerrain(world, region, rng) {
  const index = region.index + 1;
  const targets = region.items.map((item) => [item.x, item.y]);
  if (region.mark) targets.push([region.mark.x, region.mark.y]);
  if (region.shrine) targets.push([region.shrine.x, region.shrine.y]);
  for (const gate of region.gateways) targets.push([gate.x, gate.y]);
  const entrance = region.gateways[0] ?? { x: region.start.x, y: region.start.y };
  const cells = shuffle(rng, floorCells(region));
  const check = () => {
    const open = surelyOpen(region.grid);
    const seen = reachable(region.grid, entrance.x, entrance.y, open);
    return targets.every(([x, y]) => seen.has(y * MAP_W + x));
  };
  const dress = (glyph, count, indices) => {
    if (!indices.includes(index)) return;
    let placed = 0;
    for (const [x, y] of cells) {
      if (placed >= count) break;
      if (!isFloor(region.grid, x, y) || occupied(region, x, y)) continue;
      region.grid[y][x] = glyph;
      if (!check()) region.grid[y][x] = GLYPH.floor;
      else placed += 1;
    }
  };
  dress(GLYPH.chasm, 8, [3]);
  dress(GLYPH.mist, 10, [7, 8]);
  dress(GLYPH.peak, 10, [8, 9]);
  dress(GLYPH.stream, 6, [2, 5]);
}

/** Build one region: map, gateways, foes, items, quest mark and shrine. */
function buildRegion(world, rng, index) {
  const { grid, rooms } = carveRegion(rng);
  const [name, landmark] = REGION_NAMES[index];
  const region = {
    index,
    name,
    landmark,
    grid,
    rooms,
    gateways: [],
    foes: [],
    items: [],
    mark: null,
    shrine: null,
    dark: index >= 5,
    visited: false,
    awakeDone: false,
    start: roomCell(rooms[0]),
  };

  // Gateways: one back, one on, and the wind paths.
  const placeGate = (room, to, need) => {
    const cell = roomCell(room);
    let spot = cell;
    for (let ring = 0; ring < 6; ring += 1) {
      let found = null;
      for (let dy = -ring; dy <= ring && !found; dy += 1) {
        for (let dx = -ring; dx <= ring && !found; dx += 1) {
          const x = cell.x + dx;
          const y = cell.y + dy;
          if (inside(x, y) && isFloor(grid, x, y) && !occupied(region, x, y)) found = { x, y };
        }
      }
      if (found) {
        spot = found;
        break;
      }
    }
    grid[spot.y][spot.x] = to < index ? GLYPH.up : GLYPH.down;
    region.gateways.push({ x: spot.x, y: spot.y, to, need: need ?? null });
  };
  if (index > 0) placeGate(rooms[0], index - 1, null);
  if (index < REGIONS - 1) placeGate(farthestRoom(rooms, rooms[0]), index + 1, GATE_NEEDS[index + 2] ?? null);
  for (const [a, b] of WIND_PATHS) {
    if (a - 1 === index) placeGate(rooms[Math.floor(rooms.length / 2)], b - 1, GATE_NEEDS[b] ?? null);
    if (b - 1 === index) placeGate(rooms[Math.floor(rooms.length / 2)], a - 1, GATE_NEEDS[a] ?? null);
  }

  if (index === SHRINE_REGION - 1) {
    const cell = takeCell(region, shuffle(rng, floorCells(region)), { ...region.start, radius: 8 }) ?? region.start;
    region.shrine = cell;
    grid[cell.y][cell.x] = GLYPH.shrine;
  }

  // Foes.
  const kinds = foeKinds(index + 1);
  const count = 1 + rint(rng, 2) + (index >= 3 ? 1 : 0) + (index >= 6 ? 1 : 0);
  const foeCells = shuffle(rng, floorCells(region));
  for (let n = 0; n < count; n += 1) {
    const cell = takeCell(region, foeCells, { x: region.start.x, y: region.start.y, radius: 99 });
    if (!cell) break;
    if (Math.abs(cell.x - region.start.x) + Math.abs(cell.y - region.start.y) < 5 && index > 0) continue;
    region.foes.push(makeFoe(pick(rng, kinds), cell.x, cell.y));
  }

  // Gear of this region, potions and gold.
  const itemCells = shuffle(rng, floorCells(region));
  const gear = gearInRegion(index + 1);
  if (gear) {
    const cell = takeCell(region, itemCells);
    if (cell) region.items.push({ kind: 'gear', gear: gear.id, x: cell.x, y: cell.y });
  }
  for (let n = 0; n < 2; n += 1) {
    if (rng() < 0.5) continue;
    const cell = takeCell(region, itemCells);
    if (cell) region.items.push({ kind: 'potion', x: cell.x, y: cell.y });
  }
  for (let n = 0; n < 3; n += 1) {
    const cell = takeCell(region, itemCells);
    if (cell) region.items.push({ kind: 'gold', x: cell.x, y: cell.y });
  }
  if (index >= 1 && index <= 5) {
    const cell = takeCell(region, itemCells);
    if (cell) region.items.push({ kind: 'clue', x: cell.x, y: cell.y });
  }

  // The quest's mark, deep in the pass, with a guardian.
  if (world.quest.targetRegion === index + 1) {
    const cell = takeCell(region, shuffle(rng, floorCells(region)), { x: region.start.x, y: region.start.y, radius: 99 }) ?? region.start;
    if (world.quest.kind === 'beast') {
      region.foes.push(makeFoe('beast', cell.x, cell.y));
      region.mark = { ...cell, kind: 'beast' };
    } else {
      region.mark = { ...cell, kind: world.quest.kind };
      grid[cell.y][cell.x] = world.quest.kind === 'relic' ? GLYPH.relic : GLYPH.curse;
      const spot = DIRS.map(([dx, dy]) => ({ x: cell.x + dx, y: cell.y + dy })).find(({ x, y }) => inside(x, y) && isFloor(grid, x, y));
      if (spot) region.foes.push(makeFoe('guardian', spot.x, spot.y));
    }
  }

  dressTerrain(world, region, rng);
  return region;
}

/** What stepping onto terrain costs or refuses, by glyph and gear. */
export function terrainRule(world, glyph) {
  switch (glyph) {
    case GLYPH.rock:
    case GLYPH.peak:
      if (glyph === GLYPH.peak && hasGear(world, 'axe')) return { ok: true, note: 'You haul yourself over the glacier with the axe.' };
      return { ok: false, reason: glyph === GLYPH.peak ? 'The glacier is sheer ice: you would need an ice axe.' : 'The mountain wall is sheer rock.' };
    case GLYPH.chasm:
      if (hasGear(world, 'rope')) return { ok: true, note: 'You cross the chasm on the rope.' };
      return { ok: false, reason: 'The chasm is wide and the drop is long: you need a rope.' };
    case GLYPH.stream:
      return { ok: false, reason: 'The stream runs deep and fast here: the rock is the only bridge.' };
    case GLYPH.mist:
      return { ok: true, mist: !hasGear(world, 'ward'), note: hasGear(world, 'ward') ? 'The ward holds the mist off you.' : 'The cursed mist sears you: you lose a life as you cross.' };
    default:
      return { ok: true };
  }
}

export function hasGear(world, id) {
  return world.player.gear.includes(id);
}

export function grantGear(world, id) {
  if (!hasGear(world, id)) world.player.gear.push(id);
  if (id === 'blade') world.player.atk = HERO.atk + 2;
}

/** The region the player stands in. */
export function regionNow(world) {
  return world.regions[world.region];
}

/** A foe on the player's cell, if any. */
export function foeAt(region, x, y) {
  return region.foes.find((foe) => foe.x === x && foe.y === y) ?? null;
}

/** Start a run: generate all nine regions and stand the player at the Low Gate. */
export function createWorld(seedName) {
  const seedNumber = hashSeed(seedName);
  const rng = makeRng(seedNumber);
  const world = {
    seedName,
    seedNumber,
    rng,
    quest: makeQuest(rng),
    regions: [],
    region: 0,
    player: {
      x: 0, y: 0, hp: HERO.hp, maxHp: HERO.maxHp, stamina: HERO.stamina, maxStamina: HERO.maxStamina,
      atk: HERO.atk, potions: HERO.potions, gear: [], gold: 0,
    },
    awake: false,
    markTaken: false,
    won: false,
    dead: false,
    turns: 0,
    kills: 0,
    log: [],
  };
  for (let index = 0; index < REGIONS; index += 1) world.regions.push(buildRegion(world, rng, index));
  const start = world.regions[0].start;
  world.player.x = start.x;
  world.player.y = start.y;
  world.regions[0].visited = true;
  say(world, `You take the pass at the Low Gate. Seed ${seedName}: ${world.quest.title}.`);
  say(world, world.quest.clue);
  return world;
}

/** Append a line to the run's log, keeping the last few. */
export function say(world, text) {
  world.log.push(text);
  if (world.log.length > 60) world.log.shift();
}

/** Step through a gateway into another region, landing on its gateway back. */
export function transition(world, gate) {
  const target = world.regions[gate.to];
  const back = target.gateways.find((other) => other.to === world.region) ?? { x: target.start.x, y: target.start.y };
  world.region = gate.to;
  world.player.x = back.x;
  world.player.y = back.y;
  target.visited = true;
  say(world, `You pass into Region ${target.index + 1}: ${target.name}.`);
  if (world.awake && !target.awakeDone) wakeRegion(world, target);
}

/** The pass changes behind you: rubble, fresh cracks and one more thing on your trail. */
function wakeRegion(world, region) {
  region.awakeDone = true;
  const rng = makeRng((world.seedNumber ^ (region.index + 1) * 0x9e3779b1) >>> 0);
  const cells = shuffle(rng, floorCells(region));
  const open = surelyOpen(region.grid);
  const entrance = region.gateways[0] ?? { x: region.start.x, y: region.start.y };
  const targets = region.gateways.map((gate) => [gate.x, gate.y]);
  if (region.shrine) targets.push([region.shrine.x, region.shrine.y]);
  const stillReachable = () => {
    const seen = reachable(region.grid, entrance.x, entrance.y, open);
    return targets.every(([x, y]) => seen.has(y * MAP_W + x));
  };
  let rubble = 0;
  for (const [x, y] of cells) {
    if (rubble >= AWAKE.rubble) break;
    if (!isFloor(region.grid, x, y) || occupied(region, x, y)) continue;
    region.grid[y][x] = GLYPH.rubble;
    if (!stillReachable()) region.grid[y][x] = GLYPH.floor;
    else rubble += 1;
  }
  let cracks = 0;
  for (const [x, y] of cells) {
    if (cracks >= AWAKE.cracks) break;
    if (region.grid[y][x] !== GLYPH.rock || !DIRS.some(([dx, dy]) => inside(x + dx, y + dy) && isFloor(region.grid, x + dx, y + dy))) continue;
    region.grid[y][x] = GLYPH.crack;
    cracks += 1;
  }
  if (region.foes.length < 10) {
    const cell = cells.find(([x, y]) => isFloor(region.grid, x, y) && !occupied(region, x, y));
    if (cell) region.foes.push(makeFoe(pick(rng, ['wolf', 'wraith']), cell[0], cell[1]));
  }
  if (region.visited) say(world, `${region.name} has changed since you came: fallen rubble, a fresh crack, and something new moving.`);
}
