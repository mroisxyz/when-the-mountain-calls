// Keyboard and mouse: every key maps to one action of turn.js, and the on-screen buttons send
// the same actions, so a click and a key are the same move.

import { act, MOVE } from './turn.js';

const KEYS = {
  ArrowUp: MOVE.up, w: MOVE.up, k: MOVE.up,
  ArrowDown: MOVE.down, s: MOVE.down, j: MOVE.down,
  ArrowLeft: MOVE.left, a: MOVE.left, h: MOVE.left,
  ArrowRight: MOVE.right, d: MOVE.right, l: MOVE.right,
};

const ACTIONS = {
  g: { type: 'guard' },
  x: { type: 'power' },
  p: { type: 'potion' },
  '.': { type: 'wait' },
  ' ': { type: 'wait' },
};

/** Wire the page's keys and buttons; `redraw` runs after every action, `restart` on R. */
export function bindInput(world, redraw, restart) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (world.dead || world.won) {
      if (event.key === 'r' || event.key === 'R') restart();
      return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const action = KEYS[event.key] ?? ACTIONS[key];
    if (!action) return;
    event.preventDefault();
    act(world, action);
    redraw();
  });
  for (const button of document.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => {
      if (world.dead || world.won) return;
      act(world, { type: button.dataset.action });
      redraw();
    });
  }
  for (const button of document.querySelectorAll('[data-move]')) {
    button.addEventListener('click', () => {
      if (world.dead || world.won) return;
      act(world, MOVE[button.dataset.move]);
      redraw();
    });
  }
}
