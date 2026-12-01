// Bootstrap: canvas, input, the game state, and the frame loop. A ?shot=
// query picks a screenshot scene (see shots.js); ?seed= fixes the world.
// Otherwise a fresh random island starts on the title screen.

import { createInput } from './input.js';
import { newGame, update, render } from './game.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

let state;
if (shot) state = setupShot(seed, shot);
else state = newGame((Math.random() * 1e9) | 0);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(state, input, dt);
  render(state, ctx);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
