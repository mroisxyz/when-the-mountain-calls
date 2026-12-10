// Drawing only: world state in, DOM out. The map is a monospace grid of coloured glyphs
// (one <span> per run of the same colour, so a frame is cheap), and the panel and end card
// come from ui.js. No rule lives here.

import { GLYPH, colourOf, MAP_H, MAP_W } from './config.js';
import { gearById } from './gear.js';
import { endHtml, panelHtml } from './ui.js';

function escape(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The char shown for an item lying on the map. */
function itemGlyph(item) {
  if (item.kind === 'gear') return gearById(item.gear)?.glyph ?? '?';
  if (item.kind === 'potion') return GLYPH.potion;
  if (item.kind === 'gold') return GLYPH.gold;
  return GLYPH.clue;
}

/** The region's map as a grid of chars with the player and creatures over the terrain. */
function displayGrid(world) {
  const region = world.regions[world.region];
  const rows = [];
  const lamp = world.player.gear.includes('lamp');
  const dark = region.dark && !lamp;
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      rows[y] = rows[y] ?? [];
      let ch = region.grid[y][x];
      if (dark && Math.abs(x - world.player.x) + Math.abs(y - world.player.y) > 4) ch = ' ';
      rows[y][x] = ch;
    }
  }
  for (const item of region.items) rows[item.y][item.x] = itemGlyph(item);
  for (const foe of region.foes) rows[foe.y][foe.x] = foe.glyph;
  rows[world.player.y][world.player.x] = GLYPH.player;
  return rows;
}

/** The map as HTML: each row a line, each run of one colour one span. */
function mapHtml(world) {
  const rows = displayGrid(world);
  let html = '';
  for (let y = 0; y < MAP_H; y += 1) {
    let line = '';
    let run = '';
    let colour = null;
    const flush = () => {
      if (run.length > 0) line += `<span class="${colour}">${escape(run)}</span>`;
      run = '';
    };
    for (let x = 0; x < MAP_W; x += 1) {
      const ch = rows[y][x];
      const next = ch === ' ' ? 'empty' : colourOf(ch);
      if (next !== colour) {
        flush();
        colour = next;
      }
      run += ch;
    }
    flush();
    html += `${line}\n`;
  }
  return html;
}

/** Bind the renderer to the page's elements and give back a draw(world). */
export function createRenderer(elements) {
  function draw(world) {
    elements.map.innerHTML = mapHtml(world);
    elements.panel.innerHTML = panelHtml(world);
    const over = world.dead || world.won;
    elements.veil.hidden = !over;
    if (over) elements.veil.innerHTML = endHtml(world);
    elements.regionLabel.textContent = `Region ${world.region + 1} / 9`;
  }
  return { draw };
}
