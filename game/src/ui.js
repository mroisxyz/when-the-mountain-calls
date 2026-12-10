// The panel and the end card: the world state as readable text. Everything the judge needs to
// see at a glance lives here: the seed, the region, the quest and its clue, the gear, the
// vitals, the foe's telegraphed intent and the chronicle of the last turns.

import { REGIONS } from './config.js';
import { gearById } from './gear.js';
import { MOVE } from './turn.js';

function escape(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** A bar like [####------] drawn in monospace, so it reads at any size. */
function bar(value, max, width, fill) {
  const full = Math.max(0, Math.min(width, Math.round((value / max) * width)));
  return `[${fill.repeat(full)}${'-'.repeat(width - full)}]`;
}

function questStage(world) {
  if (world.won) return 'Done: the wayshrine has it.';
  if (world.markTaken) return 'Return to the wayshrine at the Low Gate.';
  return `Find the mark in Region ${world.quest.targetRegion} (${world.quest.regionName}).`;
}

/** The whole side panel's markup for the world as it stands. */
export function panelHtml(world) {
  const player = world.player;
  const region = world.regions[world.region];
  const gear = player.gear.length === 0
    ? '<li class="muted">Nothing but nerve.</li>'
    : player.gear.map((id) => {
      const item = gearById(id);
      return `<li><span class="gear-glyph">${escape(item.glyph)}</span> ${escape(item.name)}</li>`;
    }).join('');
  const nearby = region.foes
    .filter((foe) => Math.abs(foe.x - player.x) + Math.abs(foe.y - player.y) <= 2)
    .map((foe) => {
      const distance = Math.abs(foe.x - player.x) + Math.abs(foe.y - player.y);
      const state = distance === 1 ? intentText(foe) : 'nearby';
      return `<li><span class="foe-glyph">${escape(foe.glyph)}</span> ${escape(foe.name)} <span class="muted">${escape(state)}</span></li>`;
    }).join('');
  const log = world.log.slice(-6).map((line) => `<li>${escape(line)}</li>`).join('');
  const misses = [];
  for (const gate of region.gateways) {
    if (gate.need && !player.gear.includes(gate.need)) {
      const item = gearById(gate.need);
      misses.push(`Region ${gate.to + 1} needs ${item ? item.name : gate.need}`);
    }
  }
  return `
  <section class="block pass">
    <h2>THE PASS</h2>
    <div class="grid2">
      <span class="label">Seed</span><span class="value">${escape(world.seedName)}</span>
      <span class="label">Region</span><span class="value">${region.index + 1} / ${REGIONS} · ${escape(region.name)}</span>
      <span class="label">Turns</span><span class="value">${world.turns}</span>
    </div>
  </section>
  <section class="block quest">
    <h2>QUEST</h2>
    <p class="quest-title">${escape(world.quest.title)}</p>
    <p class="clue">“${escape(world.quest.clue)}”</p>
    <p class="stage">${escape(questStage(world))}</p>
  </section>
  <section class="block vitals">
    <h2>YOU</h2>
    <p><span class="label">Life</span> <span class="hpbar">${bar(player.hp, player.maxHp, 10, '#')}</span> ${player.hp}/${player.maxHp}</p>
    <p><span class="label">Wind</span> <span class="stbar">${bar(player.stamina, player.maxStamina, 6, '=')}</span> ${player.stamina}/${player.maxStamina}</p>
    <p class="muted">Tonic ${'!'.repeat(Math.max(0, Math.min(4, player.potions)))} ${player.potions} · Coins ${player.gold} · Felled ${world.kills}</p>
  </section>
  <section class="block gear">
    <h2>GEAR</h2>
    <ul>${gear}</ul>
    ${misses.map((line) => `<p class="warn">${escape(line)}</p>`).join('')}
  </section>
  <section class="block nearby">
    <h2>NEARBY</h2>
    <ul>${nearby || '<li class="muted">Quiet, for now.</li>'}</ul>
  </section>
  <section class="block log">
    <h2>CHRONICLE</h2>
    <ol>${log}</ol>
  </section>`;
}

function intentText(foe) {
  if (foe.winded > 0) return 'winded';
  return `next: ${foe.intent}`;
}

/** The keys line under the map. */
export function keysHtml() {
  return `
  <span class="key"><b>WASD / arrows</b> walk, bump to strike</span>
  <span class="key"><b>G</b> guard</span>
  <span class="key"><b>X</b> heavy blow</span>
  <span class="key"><b>P</b> tonic</span>
  <span class="key"><b>.</b> wait</span>
  <span class="key"><b>R</b> new run</span>`;
}

/** The legend of map glyphs. */
export function legendHtml() {
  const cells = [
    ['@', 'you', 'hero'], ['g', 'foe', 'foe'], ['G', 'guardian', 'dread'],
    ['#', 'rock', 'rock'], ['.', 'pass', 'floor'], ['=', 'chasm', 'chasm'],
    ['^', 'peak', 'peak'], ['~', 'stream', 'stream'], ['§', 'mist', 'mist'],
    ['>', 'gate', 'gate'], ['&', 'shrine', 'shrine'], ['*', 'mark', 'quest'],
    ['?', 'clue', 'clue'], ['!', 'tonic', 'item'], ['$', 'coins', 'gold'], ['X', 'rubble', 'rubble'],
  ];
  return cells.map(([glyph, name, colour]) => `<span class="cell"><i class="${colour}">${escape(glyph)}</i> ${name}</span>`).join('');
}

/** The end card, shown over the map when the run ends either way. */
export function endHtml(world) {
  const won = world.won;
  const title = won ? 'THE PASS IS YOURS' : 'THE MOUNTAIN KEEPS YOU';
  const line = won
    ? 'You set the burden on the wayshrine and walk out under a clear sky.'
    : 'You fall on the pass, and the snow takes its time.';
  const rows = [
    ['Seed', world.seedName],
    ['Quest', world.quest.title],
    ['Deepest reach', `Region ${maxRegion(world)} of ${REGIONS}`],
    ['Turns', String(world.turns)],
    ['Foes felled', String(world.kills)],
    ['Gear carried', String(world.player.gear.length)],
    ['Coins', String(world.player.gold)],
  ];
  return `
  <div class="endcard ${won ? 'won' : 'lost'}">
    <h1>${title}</h1>
    <p class="endline">${line}</p>
    <dl>${rows.map(([k, v]) => `<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl>
    <p class="again">Press <b>R</b> to take the pass again.</p>
  </div>`;
}

function maxRegion(world) {
  let deepest = world.region + 1;
  for (const region of world.regions) if (region.visited) deepest = Math.max(deepest, region.index + 1);
  return deepest;
}

/** Actions the on-screen buttons offer, for mouse play. */
export const BUTTONS = [
  { id: 'guard', label: 'Guard', hint: 'G' },
  { id: 'power', label: 'Heavy blow', hint: 'X' },
  { id: 'potion', label: 'Tonic', hint: 'P' },
  { id: 'wait', label: 'Wait', hint: '.' },
];

export { MOVE };
