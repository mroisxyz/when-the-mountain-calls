// Boot: read the seed and any screenshot scene from the URL, build the pass, and start drawing
// and listening. ?seed=<name> replays a pass; ?shot=<scene> stages one of the screenshots.

import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';
import { randomSeedName } from './rng.js';
import { keysHtml, legendHtml } from './ui.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || randomSeedName();
const world = createWorld(seed);

const elements = {
  map: document.getElementById('map'),
  panel: document.getElementById('panel'),
  veil: document.getElementById('veil'),
  keys: document.getElementById('keys'),
  legend: document.getElementById('legend'),
  regionLabel: document.getElementById('region-label'),
};
elements.keys.innerHTML = keysHtml();
elements.legend.innerHTML = legendHtml();

const renderer = createRenderer(elements);
const shot = params.get('shot');
if (shot) {
  document.body.classList.add('shot');
  stageShot(shot, world);
  renderer.draw(world);
} else {
  bindInput(world, () => renderer.draw(world), () => { location.href = location.pathname; });
  renderer.draw(world);
  window.__world = world;
}
