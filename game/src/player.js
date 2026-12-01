// The player: movement, the six tools, eating and drinking, and the slow
// drain of hunger, thirst and warmth that makes every day a trade-off.

import { TILE, WORLD_W, WORLD_H, tileAt, T_GRASS, T_WATER, collides, nearPond } from './world.js';
import { bedAt, tillBed, plantSeed, waterBed, harvestBed, cropStage, CROPS } from './farm.js';
import { buildingAt, nearLitFire } from './craft.js';
import { swingAtWolves } from './entities.js';
import { sfx } from './audio.js';

export const TOOLS = [
  { id: 'axe', name: 'Axe', key: '1' },
  { id: 'pick', name: 'Pickaxe', key: '2' },
  { id: 'hoe', name: 'Hoe', key: '3' },
  { id: 'can', name: 'Water Can', key: '4' },
  { id: 'torch', name: 'Torch', key: '5' },
  { id: 'seeds', name: 'Seeds', key: '6' },
];

export function newPlayer(home) {
  return {
    x: home.tx * TILE + TILE / 2,
    y: (home.ty + 1) * TILE + TILE / 2,
    hp: 100, hunger: 100, thirst: 100, warm: 100,
    tool: 'axe', seedType: 'carrot', canWater: 5, canMax: 5,
    torches: 1, facing: 1, swing: 0, swingX: 0, swingY: 0, hurtCd: 0, moving: false,
    inv: { wood: 4, stone: 2, fiber: 2, berry: 3, carrot: 0, pumpkin: 0, carrotSeed: 3, pumpkinSeed: 2, berrySeed: 1 },
  };
}

function addMsg(state, text) {
  state.msgs.push({ text, t: 4 });
  if (state.msgs.length > 4) state.msgs.shift();
}

export function movePlayer(state, input, dt) {
  const p = state.player;
  let mx = 0;
  let my = 0;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) mx += 1;
  p.moving = mx !== 0 || my !== 0;
  if (mx !== 0) p.facing = mx;
  if (mx === 0 && my === 0) return;
  const len = Math.hypot(mx, my);
  const speed = 175;
  const nx = p.x + (mx / len) * speed * dt;
  const ny = p.y + (my / len) * speed * dt;
  if (!collides(state.world, state.beds, state.buildings, nx, p.y, 12)) p.x = nx;
  if (!collides(state.world, state.beds, state.buildings, p.x, ny, 12)) p.y = ny;
  p.x = Math.max(16, Math.min(WORLD_W * TILE - 16, p.x));
  p.y = Math.max(16, Math.min(WORLD_H * TILE - 16, p.y));
}

// Use the selected tool at the world point (wx, wy). Returns nothing; the
// game reads state.msgs and state.stats for feedback.
export function useTool(state, wx, wy) {
  const p = state.player;
  const dx = wx - p.x;
  const dy = wy - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 78) { addMsg(state, 'Too far away — step closer.'); sfx.error(); return; }
  p.swing = 0.22; p.swingX = wx; p.swingY = wy;
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor(wy / TILE);

  if (p.tool === 'torch') {
    const hit = swingAtWolves(state, wx, wy, 70, 6, true);
    if (hit > 0) { state.stats.wolvesSlain += hit; sfx.wolfDie(); addMsg(state, 'The torch drives the wolf back!'); }
    else sfx.fire();
    return;
  }
  if (p.tool === 'axe') {
    const tree = state.world.trees.find((t) => t.tx === tx && t.ty === ty);
    if (tree) {
      tree.hp -= 1;
      sfx.chop();
      if (tree.hp <= 0) {
        state.world.trees = state.world.trees.filter((t) => t !== tree);
        p.inv.wood += 3;
        state.stats.chopped += 1;
        addMsg(state, '+3 wood');
        sfx.pickup();
      }
      return;
    }
    const hit = swingAtWolves(state, wx, wy, 64, 12, false);
    if (hit > 0) { state.stats.wolvesSlain += hit; sfx.wolfDie(); addMsg(state, 'You strike the wolf!'); return; }
    addMsg(state, 'Nothing to chop here.');
    return;
  }
  if (p.tool === 'pick') {
    const rock = state.world.rocks.find((r) => r.tx === tx && r.ty === ty);
    if (rock) {
      rock.hp -= 1;
      sfx.mine();
      if (rock.hp <= 0) {
        state.world.rocks = state.world.rocks.filter((r) => r !== rock);
        p.inv.stone += 3;
        addMsg(state, '+3 stone');
        sfx.pickup();
      }
      return;
    }
    addMsg(state, 'Nothing to mine here.');
    return;
  }
  if (p.tool === 'hoe') {
    if (tileAt(state.world, tx, ty) !== T_GRASS) { addMsg(state, 'The hoe needs open grass.'); sfx.error(); return; }
    if (bedAt(state.beds, tx, ty)) { addMsg(state, 'That bed is already tilled.'); return; }
    if (buildingAt(state.buildings, tx, ty)) { addMsg(state, 'Something is built there.'); return; }
    tillBed(state.beds, tx, ty);
    sfx.plant();
    addMsg(state, 'Garden bed tilled. Plant seeds with tool 6.');
    return;
  }
  if (p.tool === 'can') {
    if (nearPond(state.world, wx, wy) || nearPond(state.world, p.x, p.y)) {
      p.canWater = p.canMax;
      sfx.drink();
      addMsg(state, 'Watering can refilled at the pond.');
      return;
    }
    const bed = bedAt(state.beds, tx, ty);
    if (!bed) { addMsg(state, 'Water a garden bed — or refill at the pond.'); return; }
    if (p.canWater <= 0) { addMsg(state, 'The can is empty. Refill at the pond.'); sfx.error(); return; }
    p.canWater -= 1;
    waterBed(bed);
    sfx.water();
    addMsg(state, 'Bed watered. Crops grow faster in wet soil.');
    return;
  }
  if (p.tool === 'seeds') {
    const bed = bedAt(state.beds, tx, ty);
    if (!bed) { addMsg(state, 'Seeds go in a tilled garden bed (hoe first).'); return; }
    if (bed.crop) { addMsg(state, 'Something already grows here.'); return; }
    const seedKey = `${p.seedType}Seed`;
    if ((p.inv[seedKey] || 0) <= 0) { addMsg(state, `No ${CROPS[p.seedType].name.toLowerCase()} seeds left.`); sfx.error(); return; }
    p.inv[seedKey] -= 1;
    plantSeed(bed, p.seedType);
    sfx.plant();
    addMsg(state, `${CROPS[p.seedType].name} planted. Keep it watered.`);
  }
}

// E: the context action — harvest, pick berries, drink, light a fire, cut grass.
export function interact(state) {
  const p = state.player;
  const px = p.x;
  const py = p.y;
  // Ripe crop in reach?
  let best = null;
  let bestD = 60;
  for (const bed of state.beds) {
    if (bed.crop && cropStage(bed.crop) === 3) {
      const d = Math.hypot(bed.tx * TILE + 16 - px, bed.ty * TILE + 16 - py);
      if (d < bestD) { bestD = d; best = bed; }
    }
  }
  if (best) {
    const type = harvestBed(best);
    p.inv[type] = (p.inv[type] || 0) + 1;
    p.inv[`${type}Seed`] = (p.inv[`${type}Seed`] || 0) + CROPS[type].seedYield;
    state.stats.harvested += 1;
    sfx.harvest();
    addMsg(state, `Harvested ${CROPS[type].name}! +1 ${type}, +${CROPS[type].seedYield} seed.`);
    return;
  }
  // Berry bush in reach?
  const bush = state.world.bushes.find((b) => b.berries > 0 && Math.hypot(b.tx * TILE + 16 - px, b.ty * TILE + 16 - py) < 60);
  if (bush) {
    bush.berries -= 1;
    bush.regrow = 40;
    p.inv.berry += 2;
    if (Math.random() < 0.4) p.inv.berrySeed += 1;
    sfx.pickup();
    addMsg(state, '+2 berries');
    return;
  }
  // Drink at the pond.
  if (nearPond(state.world, px, py)) {
    p.thirst = Math.min(100, p.thirst + 35);
    sfx.drink();
    addMsg(state, 'You drink the cold pond water. +35 thirst.');
    return;
  }
  // Light or feed a fire.
  const fire = state.buildings.find((b) => (b.kind === 'campfire' || b.kind === 'signal')
    && Math.hypot(b.tx * TILE + 16 - px, b.ty * TILE + 16 - py) < 70);
  if (fire) {
    if (!fire.lit) {
      fire.lit = true;
      sfx.fire();
      addMsg(state, fire.kind === 'signal' ? 'The signal fire is lit! Survive to dawn!' : 'Campfire lit. Its glow keeps the wolves back.');
    } else if (p.inv.wood > 0) {
      p.inv.wood -= 1;
      fire.fuel = Math.min(120, (fire.fuel || 60) + 30);
      sfx.fire();
      addMsg(state, 'You feed the fire. -1 wood.');
    } else {
      addMsg(state, 'The fire burns. Bring wood to feed it.');
    }
    return;
  }
  // Cut tall grass for fibre.
  const tuft = state.world.grassTufts.find((g) => Math.hypot(g.tx * TILE + g.x - px, g.ty * TILE + g.y - py) < 46);
  if (tuft) {
    state.world.grassTufts = state.world.grassTufts.filter((g) => g !== tuft);
    p.inv.fiber += 2;
    sfx.chop();
    addMsg(state, '+2 fibre');
    return;
  }
  addMsg(state, 'Nothing to do here. Chop trees, mine stone, hoe a bed.');
}

export function eatFood(state, key) {
  const p = state.player;
  const food = { berry: 12, carrot: 22, pumpkin: 45 }[key];
  if (!food || (p.inv[key] || 0) <= 0) { sfx.error(); return; }
  p.inv[key] -= 1;
  p.hunger = Math.min(100, p.hunger + food);
  sfx.eat();
  addMsg(state, `Ate ${key}. +${food} hunger.`);
}

// The slow drain: hunger, thirst, warmth. Returns 'starved' | 'froze' | null.
export function drainStats(state, dt, isNight) {
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - dt * 0.55);
  p.thirst = Math.max(0, p.thirst - dt * 0.8);
  const warm = nearLitFire(state.buildings, p.x, p.y) || p.tool === 'torch';
  if (isNight && !warm) p.warm = Math.max(0, p.warm - dt * 2.2);
  else p.warm = Math.min(100, p.warm + dt * 6);
  if (p.hunger <= 0 || p.thirst <= 0) p.hp -= dt * 2.5;
  if (p.warm <= 0 && isNight) p.hp -= dt * 3;
  if (p.hp > 0 && p.hunger > 60 && p.thirst > 60 && p.warm > 50) p.hp = Math.min(100, p.hp + dt * 1.5);
  p.hp = Math.max(0, p.hp);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.swing = Math.max(0, p.swing - dt);
  if (p.hp <= 0) return p.hunger <= 0 || p.thirst <= 0 ? 'starved' : 'froze';
  return null;
}
