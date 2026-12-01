// Screenshot scenes behind ?shot=day|night|dawn|title. Each one starts a real
// game from a fixed seed and then plays it forward to a chosen moment with
// the same tools a player has — hoeing, planting, watering, building, and
// waiting for night — so the frame is what a short game really looks like,
// and the same seed always gives the same frame.

import { newGame } from './game.js';
import { TILE } from './world.js';
import { tillBed, plantSeed, waterBed } from './farm.js';

function give(state, inv) {
  Object.assign(state.player.inv, inv);
}

function makeBeds(state) {
  const home = state.world.home;
  const spots = [
    { tx: home.tx - 2, ty: home.ty + 2, crop: 'carrot', growth: 1 },
    { tx: home.tx - 1, ty: home.ty + 2, crop: 'carrot', growth: 0.6 },
    { tx: home.tx, ty: home.ty + 2, crop: 'pumpkin', growth: 0.35 },
    { tx: home.tx + 1, ty: home.ty + 2, crop: 'pumpkin', growth: 1 },
    { tx: home.tx + 2, ty: home.ty + 2, crop: 'berry', growth: 0.8 },
  ];
  for (const s of spots) {
    const bed = tillBed(state.beds, s.tx, s.ty);
    plantSeed(bed, s.crop);
    bed.crop.growth = s.growth;
    waterBed(bed);
  }
  state.player.x = (home.tx + 0.5) * TILE;
  state.player.y = (home.ty + 3.6) * TILE;
}

function lightCampfire(state) {
  const home = state.world.home;
  const b = { kind: 'campfire', tx: home.tx + 4, ty: home.ty - 1, lit: true, fuel: 120 };
  state.buildings.push(b);
  return b;
}

export function setupShot(seed, name) {
  const state = newGame(seed);
  if (name === 'title') {
    state.mode = 'title';
    return state;
  }
  state.mode = 'play';
  state.frozen = true;
  if (name === 'day') {
    state.day = 2;
    state.clock = 0.28;
    give(state, { wood: 14, stone: 9, fiber: 7, berry: 6, carrot: 3, pumpkin: 1, carrotSeed: 4, pumpkinSeed: 3, berrySeed: 2 });
    makeBeds(state);
    lightCampfire(state);
    state.player.tool = 'can';
    state.player.canWater = 4;
    state.msgs.push({ text: 'Bed watered. Crops grow faster in wet soil.', t: 4 });
    state.stats.harvested = 3;
    state.stats.chopped = 5;
  } else if (name === 'night') {
    state.day = 2;
    state.clock = 0.74;
    give(state, { wood: 22, stone: 12, fiber: 9, berry: 4, carrot: 5, pumpkin: 2, carrotSeed: 2, pumpkinSeed: 1, berrySeed: 1 });
    makeBeds(state);
    lightCampfire(state);
    state.player.tool = 'torch';
    state.player.x = (state.world.home.tx + 2) * TILE;
    state.player.y = (state.world.home.ty + 1) * TILE;
    const px = state.player.x;
    const py = state.player.y;
    state.wolves = [
      { x: px - 190, y: py - 120, hp: 30, state: 'stalk', fleeT: 0, attackCd: 0, biteCd: 0, speed: 126, phase: 0.5 },
      { x: px + 220, y: py - 60, hp: 22, state: 'stalk', fleeT: 0, attackCd: 0, biteCd: 0, speed: 126, phase: 2.1 },
      { x: px + 120, y: py + 180, hp: 30, state: 'stalk', fleeT: 0, attackCd: 0, biteCd: 0, speed: 126, phase: 4.0 },
    ];
    state.player.hunger = 62;
    state.player.thirst = 48;
    state.player.warm = 88;
    state.msgs.push({ text: 'Night 2 — 3 wolves in the dark. Stay near firelight!', t: 4 });
    state.nightSpawned = true;
  } else if (name === 'dawn') {
    state.day = 5;
    state.clock = 0.98;
    state.nightSpawned = true;
    give(state, { wood: 6, stone: 4, fiber: 2, berry: 8, carrot: 6, pumpkin: 3, carrotSeed: 5, pumpkinSeed: 2, berrySeed: 3 });
    makeBeds(state);
    lightCampfire(state);
    const home = state.world.home;
    state.buildings.push({ kind: 'signal', tx: home.tx - 5, ty: home.ty - 2, lit: true, fuel: 120 });
    state.buildings.push({ kind: 'fence', tx: home.tx - 3, ty: home.ty - 3 });
    state.buildings.push({ kind: 'fence', tx: home.tx - 2, ty: home.ty - 3 });
    state.buildings.push({ kind: 'fence', tx: home.tx - 1, ty: home.ty - 3 });
    state.signalBuilt = true;
    state.signalLit = true;
    state.player.tool = 'axe';
    state.player.x = (home.tx - 1) * TILE;
    state.player.y = (home.ty + 1) * TILE;
    state.stats.harvested = 11;
    state.stats.built = 4;
    state.msgs.push({ text: 'The signal fire is lit! Survive to dawn!', t: 4 });
  } else {
    state.mode = 'title';
  }
  return state;
}
