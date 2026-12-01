// Game state and the main loop: days, weather, wolves at night, the win
// arc (signal fire lit, alive at dawn) and the lose arc (health to zero).
// One day is 120 seconds: 66 of daylight, dusk, then a long dangerous night.

import { generateWorld, TILE, tileAt, T_WATER } from './world.js';
import { updateBeds } from './farm.js';
import { RECIPES, canAfford, payCost, buildingAt } from './craft.js';
import { spawnWolves, updateWolves } from './entities.js';
import { newPlayer, movePlayer, useTool, interact, eatFood, drainStats, TOOLS } from './player.js';
import { drawGame, drawTitle } from './render.js';
import { sfx, setMuted } from './audio.js';

export const DAY_LENGTH = 120;
export const WIN_DAY = 5;

export function newGame(seed) {
  const world = generateWorld(seed);
  const state = {
    seed,
    world,
    time: 0,
    day: 1,
    clock: 0.08,
    mode: 'title',
    beds: [],
    buildings: [],
    wolves: [],
    wolvesSpawned: 0,
    nightSpawned: false,
    player: newPlayer(world.home),
    msgs: [],
    weather: { rain: 0, nextRain: 45 },
    stats: { chopped: 0, harvested: 0, built: 0, wolvesSlain: 0 },
    buildOpen: false,
    buildSel: null,
    signalBuilt: false,
    signalLit: false,
    deathCause: null,
    muted: false,
  };
  return state;
}

function isNight(state) {
  return state.clock >= 0.58 && state.clock < 0.97;
}

function addMsg(state, text) {
  state.msgs.push({ text, t: 4 });
  if (state.msgs.length > 4) state.msgs.shift();
}

function startDay(state) {
  if (state.day > 1) {
    sfx.dawn();
    addMsg(state, `Day ${state.day} — the sun rises over Emberfall.`);
  }
  state.nightSpawned = false;
  // Berry bushes regrow overnight.
  for (const b of state.world.bushes) {
    if (b.berries < 3) { b.berries = 3; b.regrow = 0; }
  }
}

export function update(state, input, dt) {
  state.time += dt;
  for (const m of state.msgs) m.t -= dt;
  state.msgs = state.msgs.filter((m) => m.t > 0);

  if (state.mode === 'title') {
    if (input.clicked) {
      state.mode = 'play';
      sfx.click();
      addMsg(state, 'Day 1 — gather wood and stone, hoe a bed, plant seeds.');
    }
    return;
  }
  if (state.mode === 'over' || state.mode === 'win') {
    if (input.clicked) {
      const seed = (Math.random() * 1e9) | 0;
      const fresh = newGame(seed);
      Object.keys(state).forEach((k) => delete state[k]);
      Object.assign(state, fresh);
      state.mode = 'title';
    }
    return;
  }
  if (input.wasPressed('p') || input.wasPressed('Escape')) {
    if (state.buildOpen) { state.buildOpen = false; state.buildSel = null; }
    else state.mode = state.mode === 'pause' ? 'play' : 'pause';
  }
  if (state.mode === 'pause') {
    if (input.clicked) state.mode = 'play';
    return;
  }

  // Global keys.
  if (input.wasPressed('m')) {
    state.muted = !state.muted;
    setMuted(state.muted);
    addMsg(state, state.muted ? 'Sound muted.' : 'Sound on.');
  }
  if (input.wasPressed('b')) {
    state.buildOpen = !state.buildOpen;
    state.buildSel = null;
    sfx.click();
  }
  if (input.wasPressed('r')) {
    const p = state.player;
    p.seedType = p.seedType === 'carrot' ? 'pumpkin' : p.seedType === 'pumpkin' ? 'berry' : 'carrot';
    addMsg(state, `Seeds: ${p.seedType}. Press R to change.`);
  }
  for (const t of TOOLS) {
    if (input.wasPressed(t.key)) { state.player.tool = t.id; sfx.click(); }
  }
  if (input.wheel !== 0) {
    const idx = TOOLS.findIndex((t) => t.id === state.player.tool);
    const next = (idx + (input.wheel > 0 ? 1 : -1) + TOOLS.length) % TOOLS.length;
    state.player.tool = TOOLS[next].id;
  }
  if (input.wasPressed('e')) interact(state);
  if (input.wasPressed('q')) eatFood(state, 'berry');
  if (input.wasPressed('f')) eatFood(state, state.player.inv.carrot > 0 ? 'carrot' : 'pumpkin');

  // Build menu clicks.
  if (state.buildOpen) {
    if (input.clicked) {
      const mx = input.mouseX;
      const my = input.mouseY;
      const pw = 560;
      const px = (1280 - pw) / 2;
      const py = (720 - 320) / 2;
      let hit = false;
      for (let i = 0; i < RECIPES.length; i += 1) {
        const y = py + 78 + i * 56;
        if (mx >= px + 16 && mx <= px + pw - 16 && my >= y && my <= y + 48) {
          hit = true;
          const r = RECIPES[i];
          if (!canAfford(state.player.inv, r)) { addMsg(state, `Not enough: ${Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(', ')}.`); sfx.error(); }
          else { state.buildSel = r.id; addMsg(state, `${r.name} selected — click a tile near you to place it.`); sfx.click(); }
        }
      }
      if (!hit) { state.buildOpen = false; state.buildSel = null; }
    }
    movePlayer(state, input, dt);
    return;
  }

  // Tool use by mouse.
  if (input.clicked) {
    if (state.buildSel) {
      placeBuilding(state, input);
    } else {
      const c = currentCamera(state);
      useTool(state, input.mouseX + c.x, input.mouseY + c.y);
    }
  }

  movePlayer(state, input, dt);

  // Screenshot scenes freeze time: the frame is staged, nothing drains.
  if (state.frozen) return;

  // Clock and days.
  state.clock += dt / DAY_LENGTH;
  if (state.clock >= 1) {
    state.clock -= 1;
    state.day += 1;
    if (state.signalLit && state.day > WIN_DAY) {
      state.mode = 'win';
      sfx.win();
      return;
    }
    startDay(state);
  }

  // Weather: rain comes and goes, waters the beds, cools the night.
  state.weather.nextRain -= dt;
  if (state.weather.nextRain <= 0) {
    state.weather.rain = state.weather.rain > 0 ? 0 : 1;
    state.weather.nextRain = state.weather.rain > 0 ? 25 + Math.random() * 20 : 40 + Math.random() * 60;
    if (state.weather.rain > 0) addMsg(state, 'Rain — the beds drink, and so does the soil.');
  }

  updateBeds(state.beds, dt, state.weather.rain > 0);

  // Night falls: wolves come.
  if (isNight(state) && !state.nightSpawned) {
    state.nightSpawned = true;
    const count = Math.min(1 + state.day, 5);
    spawnWolves(state, count);
    sfx.wolf();
    addMsg(state, `Night ${state.day} — ${count} ${count === 1 ? 'wolf' : 'wolves'} in the dark. Stay near firelight!`);
  }
  if (state.wolves.length > 0) {
    const bite = updateWolves(state, dt);
    if (bite) {
      const p = state.player;
      if (p.hurtCd <= 0) {
        p.hp -= bite;
        p.hurtCd = 0.7;
        sfx.hurt();
        addMsg(state, `A wolf bites! -${bite} health.`);
      }
    }
  }
  // Wolves melt away at dawn.
  if (!isNight(state) && state.wolves.length > 0 && state.clock < 0.1) {
    state.wolves = [];
    addMsg(state, 'The wolves slip back into the forest.');
  }

  // Campfires burn down unless fed.
  for (const b of state.buildings) {
    if (b.lit && b.kind === 'campfire') {
      b.fuel = (b.fuel || 60) - dt;
      if (b.fuel <= 0) { b.lit = false; addMsg(state, 'A campfire burns out. Feed it wood (E).'); }
    }
  }
  const sig = state.buildings.find((b) => b.kind === 'signal');
  state.signalBuilt = !!sig;
  state.signalLit = !!(sig && sig.lit);

  const death = drainStats(state, dt, isNight(state));
  if (death) {
    state.mode = 'over';
    state.deathCause = death;
    sfx.lose();
  }
}

function currentCamera(state) {
  const p = state.player;
  const cx = Math.max(640, Math.min(48 * TILE - 640, p.x));
  const cy = Math.max(360, Math.min(36 * TILE - 360, p.y));
  return { x: cx - 640, y: cy - 360 };
}

function placeBuilding(state, input) {
  const c = currentCamera(state);
  const wx = input.mouseX + c.x;
  const wy = input.mouseY + c.y;
  const p = state.player;
  if (Math.hypot(wx - p.x, wy - p.y) > 120) { addMsg(state, 'Too far — build closer to yourself.'); sfx.error(); return; }
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor(wy / TILE);
  const recipe = RECIPES.find((r) => r.id === state.buildSel);
  if (!recipe) return;
  if (tileAt(state.world, tx, ty) === T_WATER) {
    addMsg(state, 'You cannot build on water.'); sfx.error(); return;
  }
  if (buildingAt(state.buildings, tx, ty) || state.beds.some((b) => b.tx === tx && b.ty === ty)) {
    addMsg(state, 'That spot is taken.'); sfx.error(); return;
  }
  payCost(p.inv, recipe);
  const b = { kind: recipe.id, tx, ty, lit: false, fuel: 60 };
  state.buildings.push(b);
  state.stats.built += 1;
  state.buildSel = null;
  state.buildOpen = false;
  sfx.craft();
  addMsg(state, `${recipe.name} built! ${recipe.id === 'campfire' || recipe.id === 'signal' ? 'Light it with E.' : ''}`);
}

export function render(state, ctx) {
  if (state.mode === 'title') { drawTitle(ctx, state); return; }
  drawGame(ctx, state);
}
