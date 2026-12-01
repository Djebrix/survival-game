// Wolves: the night threat. They spawn after dark, stalk the player, and
// shy away from campfire light and a swung torch. Their numbers grow each
// night you survive, so a fence and a fire are not optional.

import { makeRng } from './rng.js';
import { TILE, WORLD_W, WORLD_H } from './world.js';

export function spawnWolves(state, count) {
  const rng = makeRng(state.seed * 7919 + state.day * 131 + state.wolvesSpawned);
  for (let i = 0; i < count; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(420, 620);
    const x = Math.max(40, Math.min(WORLD_W * TILE - 40, state.player.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(WORLD_H * TILE - 40, state.player.y + Math.sin(angle) * dist));
    state.wolves.push({
      x, y, hp: 30, state: 'stalk', fleeT: 0, attackCd: 0, biteCd: 0,
      speed: 118 + state.day * 4, phase: rng.range(0, Math.PI * 2),
    });
    state.wolvesSpawned += 1;
  }
}

export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    w.attackCd = Math.max(0, w.attackCd - dt);
    w.biteCd = Math.max(0, w.biteCd - dt);
    if (w.fleeT > 0) {
      w.fleeT -= dt;
      w.x -= (dx / dist) * w.speed * 1.4 * dt;
      w.y -= (dy / dist) * w.speed * 1.4 * dt;
      continue;
    }
    // Firelight holds them at the edge of the glow.
    let blocked = false;
    for (const b of state.buildings) {
      if ((b.kind === 'campfire' || b.kind === 'signal') && b.lit) {
        const bx = b.tx * TILE + TILE / 2;
        const by = b.ty * TILE + TILE / 2;
        const bd = Math.hypot(w.x - bx, w.y - by);
        if (bd < 150) {
          blocked = true;
          const push = 150 - bd;
          w.x += ((w.x - bx) / (bd || 1)) * push * dt * 2;
          w.y += ((w.y - by) / (bd || 1)) * push * dt * 2;
        }
      }
    }
    if (blocked) continue;
    if (dist > 26) {
      const speed = dist > 200 ? w.speed : w.speed * 0.75;
      w.x += (dx / dist) * speed * dt;
      w.y += (dy / dist) * speed * dt;
    } else if (w.biteCd <= 0) {
      w.biteCd = 1.1;
      return 9 + state.day;
    }
    w.phase += dt * 6;
  }
  return null;
}

// A tool swing that hits a wolf: axe 12, torch 6 + a scare.
export function swingAtWolves(state, wx, wy, range, damage, scare) {
  let hit = 0;
  for (const w of state.wolves) {
    if (Math.hypot(w.x - wx, w.y - wy) < range) {
      w.hp -= damage;
      if (scare) w.fleeT = 3;
      hit += 1;
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
  return hit;
}
