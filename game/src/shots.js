// The screenshot scenes behind ?shot=cover|encounter|return|end. Each one sets up a real game
// state through the game's own objects and then lets the ordinary turn engine play it forward,
// so a screenshot is always a true render of the game: nothing is drawn that the rules could
// not produce. The same seed always gives the same frame.

import { MAP_H, MAP_W } from './config.js';
import { grantGear, makeFoe, say } from './world.js';
import { act, MOVE } from './turn.js';

/** Move the player into a region, onto a free floor cell near a point (or the middle). */
function warp(world, index, around) {
  world.region = index;
  const region = world.regions[index];
  region.visited = true;
  let best = null;
  let bestDistance = Infinity;
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      if (region.grid[y][x] !== '.') continue;
      if (region.foes.some((foe) => foe.x === x && foe.y === y)) continue;
      if (region.items.some((item) => item.x === x && item.y === y)) continue;
      const target = around ?? { x: MAP_W / 2, y: MAP_H / 2 };
      const distance = Math.abs(x - target.x) + Math.abs(y - target.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x, y };
      }
    }
  }
  if (best) {
    world.player.x = best.x;
    world.player.y = best.y;
  }
  return region;
}

/** Put the player on a free floor cell four-ways next to (x, y). */
function placeAdjacent(world, region, x, y) {
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter(({ x: sx, y: sy }) => sx >= 0 && sy >= 0 && sx < MAP_W && sy < MAP_H && region.grid[sy][sx] === '.'
      && !region.foes.some((foe) => foe.x === sx && foe.y === sy));
  if (spots.length === 0) return false;
  world.player.x = spots[0].x;
  world.player.y = spots[0].y;
  return true;
}

/** The move action that steps from the player toward (x, y), one axis at a time. */
function toward(world, x, y) {
  const dx = x - world.player.x;
  const dy = y - world.player.y;
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) return dx > 0 ? MOVE.right : MOVE.left;
  if (dy !== 0) return dy > 0 ? MOVE.down : MOVE.up;
  return MOVE.wait ?? { type: 'wait' };
}

/** A foe of `kind` in the region, spawned near the player if the pass has none. */
function ensureFoe(world, region, kind) {
  let foe = region.foes.find((other) => other.kind === kind && other.hp > 0);
  if (!foe) {
    const spot = { x: world.player.x, y: world.player.y };
    for (let radius = 2; radius < 6 && !foe; radius += 1) {
      for (let dy = -radius; dy <= radius && !foe; dy += 1) {
        for (let dx = -radius; dx <= radius && !foe; dx += 1) {
          const x = spot.x + dx;
          const y = spot.y + dy;
          if (x <= 0 || y <= 0 || x >= MAP_W - 1 || y >= MAP_H - 1) continue;
          if (region.grid[y][x] !== '.') continue;
          if (region.foes.some((other) => other.x === x && other.y === y)) continue;
          foe = makeFoe(kind, x, y);
          region.foes.push(foe);
        }
      }
    }
  }
  return foe;
}

/** Stage one named scene on `world`; an unknown name leaves the opening position. */
export function stageShot(name, world) {
  if (name === 'cover') {
    warp(world, 2, { x: MAP_W / 2, y: MAP_H / 2 });
    grantGear(world, 'rope');
    grantGear(world, 'blade');
    say(world, 'Region 3, the Broken Ravine: the chasm cuts the pass, and the rope is worth the climb.');
  } else if (name === 'encounter') {
    warp(world, 3, { x: MAP_W / 2, y: MAP_H / 2 });
    grantGear(world, 'blade');
    world.player.hp = 12;
    const wolf = ensureFoe(world, world.regions[3], 'wolf');
    if (wolf) {
      placeAdjacent(world, world.regions[3], wolf.x, wolf.y);
      act(world, { type: 'wait' });
      say(world, 'A choice: strike first, guard the pounce, or step back and make it miss.');
    }
  } else if (name === 'return') {
    const target = world.quest.targetRegion - 1;
    warp(world, target, { x: MAP_W / 2, y: MAP_H / 2 });
    const region = world.regions[target];
    if (world.quest.kind === 'beast') {
      const beast = region.foes.find((foe) => foe.kind === 'beast');
      if (beast) {
        placeAdjacent(world, region, beast.x, beast.y);
        for (let turn = 0; turn < 24 && !world.markTaken && !world.dead; turn += 1) {
          act(world, toward(world, beast.x, beast.y));
        }
      }
    } else if (region.mark) {
      placeAdjacent(world, region, region.mark.x, region.mark.y);
      act(world, toward(world, region.mark.x, region.mark.y));
    }
    world.player.hp = world.player.maxHp;
    // Walk back through a gateway: the pass wakes behind you and changes the region you enter.
    warp(world, 1, { x: MAP_W / 2, y: MAP_H / 2 });
    const gate = world.regions[1].gateways.find((other) => other.to === 0);
    if (gate) {
      placeAdjacent(world, world.regions[1], gate.x, gate.y);
      act(world, toward(world, gate.x, gate.y));
    }
  } else if (name === 'end') {
    warp(world, 5, { x: MAP_W / 2, y: MAP_H / 2 });
    grantGear(world, 'blade');
    world.player.hp = 2;
    const guardian = ensureFoe(world, world.regions[5], 'guardian');
    if (guardian) {
      placeAdjacent(world, world.regions[5], guardian.x, guardian.y);
      for (let turn = 0; turn < 6 && !world.dead; turn += 1) act(world, { type: 'wait' });
    }
  }
}
