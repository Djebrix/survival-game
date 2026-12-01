// World generation and terrain: a seeded island of grass, pine forest, stone,
// a pond to drink from and refill the watering can, berry bushes and tall
// grass to cut for fibre. Tiles are 32px; the world is 48 x 36 tiles.

import { makeRng } from './rng.js';

export const TILE = 32;
export const WORLD_W = 48;
export const WORLD_H = 36;
export const T_GRASS = 0;
export const T_WATER = 1;
export const T_SAND = 2;
export const T_PATH = 3;

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const shade = new Float32Array(WORLD_W * WORLD_H);
  for (let i = 0; i < tiles.length; i += 1) {
    tiles[i] = T_GRASS;
    shade[i] = rng.range(-0.06, 0.06);
  }

  // Pond in the north-west quarter: ellipse of water ringed with sand.
  const pond = { cx: 11, cy: 8, rx: 6.5, ry: 4.5 };
  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      const dx = (x - pond.cx) / pond.rx;
      const dy = (y - pond.cy) / pond.ry;
      const d = dx * dx + dy * dy;
      if (d < 0.8) tiles[y * WORLD_W + x] = T_WATER;
      else if (d < 1.25) tiles[y * WORLD_W + x] = T_SAND;
    }
  }

  // Homestead clearing near the centre-south, where the player starts.
  const home = { tx: 24, ty: 22 };
  for (let y = home.ty - 2; y <= home.ty + 2; y += 1) {
    for (let x = home.tx - 2; x <= home.tx + 2; x += 1) {
      if (x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H && tiles[y * WORLD_W + x] === T_GRASS) {
        tiles[y * WORLD_W + x] = T_PATH;
      }
    }
  }

  const trees = [];
  const rocks = [];
  const bushes = [];
  const grassTufts = [];
  const flowers = [];
  const isFree = (tx, ty) => {
    if (tx < 1 || ty < 1 || tx >= WORLD_W - 1 || ty >= WORLD_H - 1) return false;
    if (tiles[ty * WORLD_W + tx] !== T_GRASS) return false;
    if (Math.abs(tx - home.tx) <= 5 && Math.abs(ty - home.ty) <= 4) return false;
    return true;
  };
  const taken = new Set();
  const claim = (tx, ty) => { taken.add(`${tx},${ty}`); };
  const free = (tx, ty) => isFree(tx, ty) && !taken.has(`${tx},${ty}`);

  for (let i = 0; i < 90; i += 1) {
    const tx = rng.int(1, WORLD_W - 2);
    const ty = rng.int(1, WORLD_H - 2);
    if (free(tx, ty)) { claim(tx, ty); trees.push({ tx, ty, hp: 3, kind: rng.pick(['pine', 'pine', 'oak']) }); }
  }
  for (let i = 0; i < 34; i += 1) {
    const tx = rng.int(1, WORLD_W - 2);
    const ty = rng.int(1, WORLD_H - 2);
    if (free(tx, ty)) { claim(tx, ty); rocks.push({ tx, ty, hp: 3 }); }
  }
  for (let i = 0; i < 26; i += 1) {
    const tx = rng.int(1, WORLD_W - 2);
    const ty = rng.int(1, WORLD_H - 2);
    if (free(tx, ty)) { claim(tx, ty); bushes.push({ tx, ty, berries: 3, regrow: 0 }); }
  }
  for (let i = 0; i < 130; i += 1) {
    const tx = rng.int(0, WORLD_W - 1);
    const ty = rng.int(0, WORLD_H - 1);
    if (tiles[ty * WORLD_W + tx] === T_GRASS && !taken.has(`${tx},${ty}`)) {
      grassTufts.push({ tx, ty, x: rng.range(4, 28), y: rng.range(4, 28) });
    }
  }
  for (let i = 0; i < 60; i += 1) {
    const tx = rng.int(0, WORLD_W - 1);
    const ty = rng.int(0, WORLD_H - 1);
    if (tiles[ty * WORLD_W + tx] === T_GRASS) flowers.push({ tx, ty, x: rng.range(4, 28), y: rng.range(4, 28), color: rng.pick(['#e86a8a', '#f2d06b', '#c9a7f5', '#f5f5f5']) });
  }

  return { tiles, shade, trees, rocks, bushes, grassTufts, flowers, pond, home };
}

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return T_WATER;
  return world.tiles[ty * WORLD_W + tx];
}

export function isWaterTile(world, tx, ty) { return tileAt(world, tx, ty) === T_WATER; }

// True when a circle at (px, py) with radius r hits a solid tile or obstacle.
export function collides(world, beds, buildings, px, py, r) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  for (let y = ty - 1; y <= ty + 1; y += 1) {
    for (let x = tx - 1; x <= tx + 1; x += 1) {
      if (isWaterTile(world, x, y)) {
        const cx = Math.max(x * TILE, Math.min(px, x * TILE + TILE));
        const cy = Math.max(y * TILE, Math.min(py, y * TILE + TILE));
        if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return true;
      }
    }
  }
  for (const t of world.trees) {
    const cx = t.tx * TILE + TILE / 2;
    const cy = t.ty * TILE + TILE - 6;
    if ((px - cx) ** 2 + (py - cy) ** 2 < (r + 8) ** 2) return true;
  }
  for (const rock of world.rocks) {
    const cx = rock.tx * TILE + TILE / 2;
    const cy = rock.ty * TILE + TILE / 2;
    if ((px - cx) ** 2 + (py - cy) ** 2 < (r + 11) ** 2) return true;
  }
  for (const b of buildings) {
    if (b.kind === 'fence') {
      const cx = b.tx * TILE + TILE / 2;
      const cy = b.ty * TILE + TILE / 2;
      if ((px - cx) ** 2 + (py - cy) ** 2 < (r + 13) ** 2) return true;
    }
  }
  for (const bed of beds) {
    // Beds are walkable (you step between the rows), so no collision.
    void bed;
  }
  return false;
}

export function nearPond(world, px, py) {
  const dx = (px - world.pond.cx * TILE) / (world.pond.rx * TILE);
  const dy = (py - world.pond.cy * TILE) / (world.pond.ry * TILE);
  return dx * dx + dy * dy < 1.35;
}
