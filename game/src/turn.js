// One turn of play: the player's action resolved against the region, then every nearby foe
// acts on its visible intent. A refused action (a wall, an empty potion pouch) costs no turn,
// so the player can reconsider without being punished for a mistyped key.

import { ACT, FOE, GLYPH, HERO, MAP_H, MAP_W } from './config.js';
import { advanceIntent, describeIntent, intentDamage, intentVerb, isLeap } from './combat.js';
import { foeAt, hasGear, regionNow, say, terrainRule, transition } from './world.js';
import { gearById } from './gear.js';

function inside(x, y) {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

function canFoeStep(region, x, y) {
  if (!inside(x, y)) return false;
  const glyph = region.grid[y][x];
  if ([GLYPH.rock, GLYPH.rubble, GLYPH.stream, GLYPH.chasm, GLYPH.peak].includes(glyph)) return false;
  if (region.foes.some((foe) => foe.x === x && foe.y === y)) return false;
  return true;
}

/** A foe steps toward the player along the longer axis, the other way when that is blocked. */
function chase(world, region, foe) {
  const dx = Math.sign(world.player.x - foe.x);
  const dy = Math.sign(world.player.y - foe.y);
  const tries = Math.abs(world.player.x - foe.x) >= Math.abs(world.player.y - foe.y)
    ? [[dx, 0], [0, dy]]
    : [[0, dy], [dx, 0]];
  for (const [mx, my] of tries) {
    if ((mx === 0 && my === 0) || !canFoeStep(region, foe.x + mx, foe.y + my)) continue;
    foe.x += mx;
    foe.y += my;
    return true;
  }
  return false;
}

function hurtPlayer(world, amount) {
  world.player.hp = Math.max(0, world.player.hp - amount);
  if (world.player.hp <= 0) world.dead = true;
}

/** Every foe in the region takes its turn; `guarded` halves what lands this round. */
function foesAct(world, region, guarded) {
  for (const foe of region.foes) {
    if (world.dead || world.won) return;
    const dx = world.player.x - foe.x;
    const dy = world.player.y - foe.y;
    const distance = Math.abs(dx) + Math.abs(dy);
    if (distance === 1) {
      if (foe.winded > 0) {
        foe.winded -= 1;
        say(world, `${foe.name} shakes off its miss.`);
      } else if (intentDamage(foe) === 0) {
        say(world, `${foe.name} ${intentVerb(foe)}.`);
      } else {
        let damage = intentDamage(foe);
        if (guarded) damage = Math.max(0, Math.ceil(damage / 2));
        hurtPlayer(world, damage);
        say(world, `${foe.name} ${intentVerb(foe)}: -${damage} life${guarded ? ' (guarded)' : ''}.`);
        if (foe.intent === 'drain' && damage > 0 && foe.hp < foe.maxHp) foe.hp += 1;
      }
      advanceIntent(foe);
    } else if (distance === 2 && isLeap(foe)) {
      say(world, `${foe.name} leaps and falls short: it is winded.`);
      foe.winded = FOE.windedTurns;
      advanceIntent(foe);
    } else if (distance <= FOE.sense) {
      chase(world, region, foe);
    }
  }
}

function killFoe(world, region, foe) {
  region.foes.splice(region.foes.indexOf(foe), 1);
  world.kills += 1;
  say(world, `${foe.name} falls.`);
  if (foe.kind === 'beast' && !world.markTaken) {
    world.markTaken = true;
    world.awake = true;
    if (region.mark) region.mark.taken = true;
    say(world, 'The beast is dead. The pass stirs: return to the wayshrine.');
  }
}

function attack(world, region, foe, bonus) {
  const damage = world.player.atk + bonus;
  foe.hp -= damage;
  say(world, `You strike ${foe.name} for ${damage}.`);
  if (foe.hp <= 0) killFoe(world, region, foe);
  else say(world, describeIntent(foe));
}

function pickup(world, region, x, y) {
  const index = region.items.findIndex((item) => item.x === x && item.y === y);
  if (index === -1) return;
  const item = region.items[index];
  region.items.splice(index, 1);
  if (item.kind === 'gear') {
    const gear = gearById(item.gear);
    if (gear && !hasGear(world, gear.id)) {
      world.player.gear.push(gear.id);
      if (gear.id === 'blade') world.player.atk = HERO.atk + 2;
      say(world, `You find the ${gear.name}. ${gear.line}`);
    }
  } else if (item.kind === 'potion') {
    world.player.potions += 1;
    say(world, 'You pocket a flask of pine tonic (+1 potion).');
  } else if (item.kind === 'gold') {
    world.player.gold += 5;
    say(world, 'You gather a few old coins (+5).');
  } else if (item.kind === 'clue') {
    say(world, `A scratched marker: "${world.quest.clue}"`);
  }
}

/** What the cell holds, in order: mark, shrine, gate. Returns true when it changed region. */
function stepOnto(world, region, x, y) {
  pickup(world, region, x, y);
  if (region.mark && !world.markTaken && region.mark.kind !== 'beast' && region.mark.x === x && region.mark.y === y) {
    world.markTaken = true;
    world.awake = true;
    region.grid[y][x] = GLYPH.floor;
    if (region.mark.kind === 'relic') {
      say(world, 'You lift the Sunken Relic from its stone cradle. The mountain feels it.');
    } else {
      say(world, 'You smash the curse stone. Cold air rushes out of the pass.');
      hurtPlayer(world, 2);
    }
    say(world, `${world.quest.ended}.`);
  }
  if (region.shrine && region.shrine.x === x && region.shrine.y === y) {
    if (world.markTaken) {
      world.won = true;
      say(world, 'You lay your burden on the wayshrine. The mountain is quiet.');
    } else if (!region.shrineUsed) {
      region.shrineUsed = true;
      world.player.hp = world.player.maxHp;
      say(world, 'The old wayshrine warms you: life restored.');
    }
  }
  const gate = region.gateways.find((other) => other.x === x && other.y === y);
  if (gate) {
    if (gate.need && !hasGear(world, gate.need)) {
      const gear = gearById(gate.need);
      say(world, `The way to Region ${gate.to + 1} is barred: you need the ${gear ? gear.name : gate.need}.`);
      return false;
    }
    transition(world, gate);
    return true;
  }
  return false;
}

/**
 * Apply one action: {type: 'move', dx, dy} | {type: 'guard'} | {type: 'power'} |
 * {type: 'potion'} | {type: 'wait'}. Returns true when a turn passed.
 */
export function act(world, action) {
  if (world.dead || world.won) return false;
  const region = regionNow(world);
  let turn = false;
  let guarded = false;
  let moved = false;

  if (action.type === 'move') {
    const x = world.player.x + action.dx;
    const y = world.player.y + action.dy;
    if (!inside(x, y)) {
      say(world, 'The edge of the pass: nothing but weather that way.');
    } else {
      const foe = foeAt(region, x, y);
      if (foe) {
        attack(world, region, foe, 0);
        turn = true;
      } else {
        const rule = terrainRule(world, region.grid[y][x]);
        if (!rule.ok) {
          say(world, rule.reason);
        } else {
          if (rule.mist) hurtPlayer(world, 1);
          if (!world.dead) {
            world.player.x = x;
            world.player.y = y;
            if (rule.note) say(world, rule.note);
            moved = stepOnto(world, region, x, y);
            turn = true;
          }
        }
      }
    }
  } else if (action.type === 'guard') {
    guarded = true;
    world.player.stamina = Math.min(world.player.maxStamina, world.player.stamina + ACT.guardStamina);
    say(world, 'You set your stance and breathe.');
    turn = true;
  } else if (action.type === 'power') {
    const adjacent = region.foes.filter((foe) => Math.abs(foe.x - world.player.x) + Math.abs(foe.y - world.player.y) === 1);
    if (world.player.stamina < ACT.powerCost) {
      say(world, 'You are too winded for a heavy blow.');
    } else if (adjacent.length === 0) {
      say(world, 'There is nothing beside you to hit.');
    } else {
      world.player.stamina -= ACT.powerCost;
      say(world, 'You swing wide and hard!');
      for (const foe of [...adjacent]) attack(world, region, foe, ACT.powerBonus);
      turn = true;
    }
  } else if (action.type === 'potion') {
    if (world.player.potions <= 0) {
      say(world, 'Your flask is empty.');
    } else if (world.player.hp >= world.player.maxHp) {
      say(world, 'You are already whole: keep the tonic.');
    } else {
      world.player.potions -= 1;
      world.player.hp = Math.min(world.player.maxHp, world.player.hp + ACT.potionHeal);
      say(world, `You drink a tonic: +${ACT.potionHeal} life.`);
      turn = true;
    }
  } else if (action.type === 'wait') {
    say(world, 'You hold still and listen.');
    turn = true;
  }

  if (turn && !world.dead && !world.won) {
    foesAct(world, regionNow(world), guarded);
    world.turns += 1;
    if (world.turns % 3 === 0) {
      world.player.stamina = Math.min(world.player.maxStamina, world.player.stamina + 1);
    }
    if (world.dead) say(world, 'You fall on the pass. The mountain keeps you.');
  }
  return turn;
}

/** The four directions as actions, for input and for the scene scripts. */
export const MOVE = {
  up: { type: 'move', dx: 0, dy: -1 },
  down: { type: 'move', dx: 0, dy: 1 },
  left: { type: 'move', dx: -1, dy: 0 },
  right: { type: 'move', dx: 1, dy: 0 },
};

/** Adjacent foes, nearest first, for the panel's intent list. */
export function nearbyFoes(world) {
  const region = regionNow(world);
  return region.foes
    .filter((foe) => Math.abs(foe.x - world.player.x) + Math.abs(foe.y - world.player.y) === 1)
    .map((foe) => describeIntent(foe));
}
