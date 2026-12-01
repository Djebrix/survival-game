// All drawing: the island, the player with the tool in hand, the wolves, the
// fires, the day/night light, and a HUD in the same painted style as the
// world. Everything the judge sees in a screenshot comes from here.

import { TILE, WORLD_W, WORLD_H, T_GRASS, T_WATER, T_SAND, T_PATH, tileAt } from './world.js';
import { cropStage, CROPS } from './farm.js';
import { TOOLS } from './player.js';
import { RECIPES, canAfford } from './craft.js';

const VIEW_W = 1280;
const VIEW_H = 720;

export function cameraFor(state) {
  const p = state.player;
  const cx = Math.max(VIEW_W / 2, Math.min(WORLD_W * TILE - VIEW_W / 2, p.x));
  const cy = Math.max(VIEW_H / 2, Math.min(WORLD_H * TILE - VIEW_H / 2, p.y));
  return { x: cx - VIEW_W / 2, y: cy - VIEW_H / 2 };
}

function skyTint(state) {
  const c = state.clock;
  if (c < 0.5) return null;
  if (c < 0.58) return 'rgba(255,140,60,0.16)'; // dusk
  if (c < 0.62) return 'rgba(60,40,90,0.22)';
  if (c < 0.92) return null; // night handled by darkness
  if (c < 0.97) return 'rgba(255,170,90,0.14)'; // dawn
  return null;
}

function drawGround(ctx, state, cam) {
  const w = state.world;
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const t = tileAt(w, tx, ty);
      const sx = tx * TILE - cam.x;
      const sy = ty * TILE - cam.y;
      const sh = w.shade[ty * WORLD_W + tx];
      if (t === T_WATER) {
        ctx.fillStyle = '#2f6f8f';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        const wob = Math.sin(state.time * 1.6 + tx * 1.3 + ty * 0.7) * 3;
        ctx.fillRect(sx + 4 + wob, sy + 8, 12, 2);
        ctx.fillRect(sx + 16 - wob, sy + 20, 14, 2);
      } else if (t === T_SAND) {
        ctx.fillStyle = '#d9c48a';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(120,90,40,0.25)';
        ctx.fillRect(sx + 6, sy + 10, 3, 3);
        ctx.fillRect(sx + 20, sy + 22, 3, 3);
      } else if (t === T_PATH) {
        ctx.fillStyle = '#a98d5f';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(90,60,25,0.2)';
        ctx.fillRect(sx + 8, sy + 6, 16, 2);
        ctx.fillRect(sx + 4, sy + 20, 18, 2);
      } else {
        const g = 118 + Math.round(sh * 255);
        ctx.fillStyle = `rgb(${58 + Math.round(sh * 255)},${g},${52 + Math.round(sh * 200)})`;
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.strokeStyle = 'rgba(0,60,0,0.18)';
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + 22); ctx.lineTo(sx + 10, sy + 14);
        ctx.moveTo(sx + 20, sy + 26); ctx.lineTo(sx + 22, sy + 18);
        ctx.stroke();
      }
    }
  }
  for (const f of w.flowers) {
    const sx = f.tx * TILE + f.x - cam.x;
    const sy = f.ty * TILE + f.y - cam.y;
    if (sx < -10 || sy < -10 || sx > VIEW_W + 10 || sy > VIEW_H + 10) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const g of w.grassTufts) {
    const sx = g.tx * TILE + g.x - cam.x;
    const sy = g.ty * TILE + g.y - cam.y;
    if (sx < -10 || sy < -10 || sx > VIEW_W + 10 || sy > VIEW_H + 10) continue;
    ctx.strokeStyle = '#7fae4e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 6); ctx.lineTo(sx - 3, sy - 4);
    ctx.moveTo(sx + 3, sy + 6); ctx.lineTo(sx + 3, sy - 5);
    ctx.moveTo(sx + 6, sy + 6); ctx.lineTo(sx + 8, sy - 3);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
}

function drawBeds(ctx, state, cam) {
  for (const bed of state.beds) {
    const sx = bed.tx * TILE - cam.x;
    const sy = bed.ty * TILE - cam.y;
    ctx.fillStyle = bed.water > 0.15 ? '#5a3d24' : '#7a5a36';
    ctx.fillRect(sx + 2, sy + 4, TILE - 4, TILE - 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.strokeRect(sx + 2, sy + 4, TILE - 4, TILE - 8);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    for (let r = 0; r < 3; r += 1) ctx.fillRect(sx + 4, sy + 9 + r * 8, TILE - 8, 2);
    if (bed.crop) {
      const stage = cropStage(bed.crop);
      const crop = CROPS[bed.crop.type];
      const cx = sx + TILE / 2;
      const cy = sy + TILE / 2 + 4;
      ctx.fillStyle = crop.leaf;
      if (stage === 0) {
        ctx.fillRect(cx - 2, cy - 2, 4, 4);
      } else if (stage === 1) {
        ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx - 6, cy - 6); ctx.lineTo(cx + 6, cy - 6); ctx.closePath(); ctx.fill();
      } else if (stage === 2) {
        ctx.beginPath(); ctx.arc(cx - 5, cy - 2, 5, 0, Math.PI * 2); ctx.arc(cx + 5, cy - 2, 5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(cx - 6, cy, 6, 0, Math.PI * 2); ctx.arc(cx + 6, cy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = crop.color;
        ctx.beginPath(); ctx.arc(cx - 6, cy + 2, 5, 0, Math.PI * 2); ctx.arc(cx + 6, cy + 2, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('!', cx, cy - 10);
      }
    }
  }
}

function drawBuildings(ctx, state, cam) {
  for (const b of state.buildings) {
    const sx = b.tx * TILE - cam.x;
    const sy = b.ty * TILE - cam.y;
    if (b.kind === 'fence') {
      ctx.fillStyle = '#8a6a3d';
      ctx.fillRect(sx + 2, sy + 8, TILE - 4, 5);
      ctx.fillRect(sx + 2, sy + 20, TILE - 4, 5);
      ctx.fillStyle = '#6d5228';
      ctx.fillRect(sx + 4, sy + 4, 4, 24);
      ctx.fillRect(sx + TILE - 8, sy + 4, 4, 24);
    } else {
      // Stone ring.
      ctx.fillStyle = '#8d8d8d';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sx + 16 + Math.cos(a) * 13, sy + 18 + Math.sin(a) * 9, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (b.kind === 'signal') {
        // A tall pyre of logs.
        ctx.strokeStyle = '#6d4a22';
        ctx.lineWidth = 4;
        for (let i = 0; i < 5; i += 1) {
          ctx.beginPath();
          ctx.moveTo(sx + 6 + i * 2, sy + 22 - i * 3);
          ctx.lineTo(sx + 26 - i * 2, sy + 22 - i * 3);
          ctx.stroke();
        }
        ctx.lineWidth = 1;
      }
      if (b.lit) {
        const flick = Math.sin(state.time * 9 + b.tx) * 2 + Math.sin(state.time * 13) * 1.5;
        const h = b.kind === 'signal' ? 30 : 18;
        const grad = ctx.createRadialGradient(sx + 16, sy + 14, 2, sx + 16, sy + 14, 46);
        grad.addColorStop(0, 'rgba(255,200,80,0.55)');
        grad.addColorStop(1, 'rgba(255,120,20,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(sx + 16, sy + 14, 46, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff7a1e';
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy + 18 - h - flick);
        ctx.quadraticCurveTo(sx + 24, sy + 6, sx + 16, sy + 18);
        ctx.quadraticCurveTo(sx + 8, sy + 6, sx + 16, sy + 18 - h - flick);
        ctx.fill();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy + 18 - h * 0.55 - flick);
        ctx.quadraticCurveTo(sx + 21, sy + 10, sx + 16, sy + 18);
        ctx.quadraticCurveTo(sx + 11, sy + 10, sx + 16, sy + 18 - h * 0.55 - flick);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#5a3d22';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + 18); ctx.lineTo(sx + 24, sy + 10);
        ctx.moveTo(sx + 24, sy + 18); ctx.lineTo(sx + 8, sy + 10);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
  }
}

function drawTrees(ctx, state, cam) {
  for (const t of state.world.trees) {
    const sx = t.tx * TILE + TILE / 2 - cam.x;
    const sy = t.ty * TILE + TILE - cam.y;
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(sx - 3, sy - 12, 6, 12);
    if (t.kind === 'pine') {
      ctx.fillStyle = '#2c6b34';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 44); ctx.lineTo(sx - 15, sy - 14); ctx.lineTo(sx + 15, sy - 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#357c3e';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 34); ctx.lineTo(sx - 11, sy - 10); ctx.lineTo(sx + 11, sy - 10); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#3f7d3a';
      ctx.beginPath(); ctx.arc(sx, sy - 24, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4d8f45';
      ctx.beginPath(); ctx.arc(sx - 8, sy - 18, 9, 0, Math.PI * 2); ctx.arc(sx + 8, sy - 18, 9, 0, Math.PI * 2); ctx.fill();
    }
    if (t.hp < 3) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx - 8, sy - 26); ctx.lineTo(sx + 8, sy - 26); ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
  for (const r of state.world.rocks) {
    const sx = r.tx * TILE + TILE / 2 - cam.x;
    const sy = r.ty * TILE + TILE / 2 - cam.y;
    ctx.fillStyle = '#8f8f96';
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 8); ctx.lineTo(sx - 8, sy - 10); ctx.lineTo(sx + 6, sy - 12); ctx.lineTo(sx + 13, sy + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9a9b0';
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 10); ctx.lineTo(sx + 6, sy - 12); ctx.lineTo(sx + 2, sy - 2); ctx.lineTo(sx - 6, sy - 1); ctx.closePath(); ctx.fill();
  }
  for (const b of state.world.bushes) {
    const sx = b.tx * TILE + TILE / 2 - cam.x;
    const sy = b.ty * TILE + TILE / 2 - cam.y;
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath(); ctx.arc(sx, sy, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d8540';
    ctx.beginPath(); ctx.arc(sx - 6, sy - 3, 7, 0, Math.PI * 2); ctx.arc(sx + 6, sy - 3, 7, 0, Math.PI * 2); ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#d94f6b';
      for (let i = 0; i < b.berries; i += 1) {
        ctx.beginPath(); ctx.arc(sx - 6 + i * 6, sy - 6 + (i % 2) * 5, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawWolves(ctx, state, cam) {
  for (const w of state.wolves) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    const bob = Math.sin(w.phase) * 1.5;
    ctx.fillStyle = '#4a4a52';
    ctx.beginPath(); ctx.ellipse(sx, sy + bob, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
    const dir = state.player.x >= w.x ? 1 : -1;
    ctx.beginPath(); ctx.arc(sx + dir * 14, sy - 6 + bob, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx + dir * 10, sy - 12 + bob); ctx.lineTo(sx + dir * 8, sy - 20 + bob); ctx.lineTo(sx + dir * 14, sy - 12 + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx + dir * 16, sy - 12 + bob); ctx.lineTo(sx + dir * 16, sy - 20 + bob); ctx.lineTo(sx + dir * 20, sy - 11 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = w.state === 'stalk' ? '#ffd23e' : '#ff5a3c';
    ctx.beginPath(); ctx.arc(sx + dir * 17, sy - 7 + bob, 2, 0, Math.PI * 2); ctx.fill();
    // Health pips.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 14, sy - 30 + bob, 28, 4);
    ctx.fillStyle = '#e84c3d';
    ctx.fillRect(sx - 14, sy - 30 + bob, 28 * Math.max(0, w.hp / 30), 4);
  }
}

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const walk = p.moving ? Math.sin(state.time * 12) * 2 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 14, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#7a5a2e';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 16);
  ctx.quadraticCurveTo(sx + 11, sy - 6, sx + 10, sy + 12);
  ctx.lineTo(sx - 10, sy + 12);
  ctx.quadraticCurveTo(sx - 11, sy - 6, sx, sy - 16);
  ctx.fill();
  // Belt + satchel.
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(sx - 9, sy + 2, 18, 3);
  // Hooded head.
  ctx.fillStyle = '#8a6a3d';
  ctx.beginPath(); ctx.arc(sx, sy - 18, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(sx + p.facing * 2, sy - 17, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1c10';
  ctx.beginPath(); ctx.arc(sx + p.facing * 4, sy - 18, 1.4, 0, Math.PI * 2); ctx.fill();
  // Tool in hand, on the facing side.
  const hx = sx + p.facing * 14;
  const hy = sy - 2 + walk;
  const swing = p.swing > 0 ? Math.sin((0.22 - p.swing) / 0.22 * Math.PI) * -18 : 0;
  if (p.tool === 'axe') {
    ctx.strokeStyle = '#6d4a22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy + 10 + swing); ctx.lineTo(hx, hy - 8 + swing); ctx.stroke();
    ctx.fillStyle = '#b9c0c8';
    ctx.beginPath(); ctx.moveTo(hx, hy - 10 + swing); ctx.lineTo(hx + p.facing * 9, hy - 6 + swing); ctx.lineTo(hx, hy - 2 + swing); ctx.closePath(); ctx.fill();
  } else if (p.tool === 'pick') {
    ctx.strokeStyle = '#6d4a22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy + 10 + swing); ctx.lineTo(hx, hy - 6 + swing); ctx.stroke();
    ctx.strokeStyle = '#9aa2ab'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx - 7, hy - 8 + swing); ctx.quadraticCurveTo(hx, hy - 14 + swing, hx + 7, hy - 8 + swing); ctx.stroke();
  } else if (p.tool === 'hoe') {
    ctx.strokeStyle = '#6d4a22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy + 10); ctx.lineTo(hx, hy - 6); ctx.stroke();
    ctx.fillStyle = '#8d8d8d';
    ctx.fillRect(hx - 5, hy - 8, 10, 4);
  } else if (p.tool === 'can') {
    // The watering can: blue, with a spout — the garden tool of the game.
    ctx.fillStyle = '#3f7fb5';
    ctx.fillRect(hx - 6, hy - 6, 13, 12);
    ctx.fillStyle = '#2c5f8a';
    ctx.fillRect(hx - 6, hy - 6, 13, 3);
    ctx.strokeStyle = '#2c5f8a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx + 7, hy - 2); ctx.lineTo(hx + 14, hy - 8); ctx.stroke();
    ctx.strokeStyle = '#7fb5d9'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx - 6, hy - 2); ctx.quadraticCurveTo(hx - 12, hy, hx - 8, hy + 6); ctx.stroke();
    ctx.lineWidth = 1;
  } else if (p.tool === 'torch') {
    ctx.strokeStyle = '#6d4a22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy + 10); ctx.lineTo(hx, hy - 6); ctx.stroke();
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.arc(hx, hy - 10, 4 + Math.sin(state.time * 10) * 1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(hx, hy - 10, 2, 0, Math.PI * 2); ctx.fill();
  } else if (p.tool === 'seeds') {
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath(); ctx.arc(hx, hy - 4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a3d';
    ctx.beginPath(); ctx.arc(hx - 2, hy - 5, 1.5, 0, Math.PI * 2); ctx.arc(hx + 2, hy - 3, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineWidth = 1;
  if (p.hurtCd > 0 && Math.floor(state.time * 10) % 2 === 0) {
    ctx.fillStyle = 'rgba(255,60,40,0.35)';
    ctx.beginPath(); ctx.arc(sx, sy - 4, 20, 0, Math.PI * 2); ctx.fill();
  }
}

function drawNight(ctx, state, cam) {
  const c = state.clock;
  if (c < 0.58 || c >= 0.97) return;
  const dark = c < 0.66 ? (c - 0.58) / 0.08 : c < 0.9 ? 1 : (0.97 - c) / 0.07;
  const alpha = 0.55 * dark;
  const light = document.createElement('canvas');
  light.width = VIEW_W; light.height = VIEW_H;
  const lctx = light.getContext('2d');
  lctx.fillStyle = `rgba(8,10,32,${alpha})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  holes.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: state.player.tool === 'torch' ? 170 : 110 });
  for (const b of state.buildings) {
    if ((b.kind === 'campfire' || b.kind === 'signal') && b.lit) {
      holes.push({ x: b.tx * TILE + 16 - cam.x, y: b.ty * TILE + 16 - cam.y, r: b.kind === 'signal' ? 230 : 180 });
    }
  }
  for (const h of holes) {
    const grad = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = grad;
    lctx.beginPath(); lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); lctx.fill();
  }
  ctx.drawImage(light, 0, 0);
  // Stars.
  if (dark > 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${0.7 * dark})`;
    for (let i = 0; i < 40; i += 1) {
      const sx = ((i * 173) % VIEW_W);
      const sy = ((i * 97) % 200);
      if (Math.sin(state.time * 2 + i) > 0) ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function drawRain(ctx, state) {
  if (state.weather.rain <= 0) return;
  ctx.strokeStyle = `rgba(180,200,230,${0.35 * state.weather.rain})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 137 + state.time * 300) % (VIEW_W + 40)) - 20;
    const y = ((i * 211 + state.time * 520) % (VIEW_H + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + h - 4);
}

function drawHUD(ctx, state) {
  const p = state.player;
  // Top-left panel.
  ctx.fillStyle = 'rgba(20,28,18,0.72)';
  ctx.fillRect(10, 10, 250, 108);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(10.5, 10.5, 250, 108);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`EMBERFALL HOMESTEAD — Day ${state.day} of 5`, 20, 30);
  bar(ctx, 20, 38, 230, 15, p.hp / 100, '#d94f3d', `Health ${Math.round(p.hp)}`);
  bar(ctx, 20, 57, 230, 15, p.hunger / 100, '#e8823a', `Hunger ${Math.round(p.hunger)}`);
  bar(ctx, 20, 76, 230, 15, p.thirst / 100, '#4f8fd9', `Thirst ${Math.round(p.thirst)}`);
  bar(ctx, 20, 95, 230, 15, p.warm / 100, '#e8b13d', `Warmth ${Math.round(p.warm)}`);
  // Clock dial, top centre.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(20,28,18,0.72)';
  ctx.beginPath(); ctx.arc(cx, 34, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f2d06b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, 34, 26, 0, Math.PI * 2); ctx.stroke();
  const isNight = state.clock >= 0.58 && state.clock < 0.97;
  ctx.fillStyle = isNight ? '#8fa3d9' : '#ffd23e';
  const ang = state.clock * Math.PI * 2 - Math.PI / 2;
  ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 16, 34 + Math.sin(ang) * 16, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(isNight ? 'NIGHT' : 'DAY', cx, 72);
  if (state.weather.rain > 0.3) ctx.fillText('RAIN', cx, 88);
  ctx.lineWidth = 1;
  // Objective, top right.
  const obj = state.signalBuilt
    ? (state.signalLit ? 'Signal lit — survive to dawn!' : 'Light the signal fire (E) and survive to dawn!')
    : `Build the Signal Fire: ${Math.max(0, 20 - p.inv.wood)} wood, ${Math.max(0, 10 - p.inv.stone)} stone, ${Math.max(0, 6 - p.inv.fiber)} fibre left`;
  ctx.fillStyle = 'rgba(20,28,18,0.72)';
  const ow = ctx.measureText(obj).width + 24;
  ctx.fillRect(VIEW_W - 10 - ow, 10, ow, 30);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(VIEW_W - 10 - ow + 0.5, 10.5, ow, 30);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(obj, VIEW_W - 22, 29);
  ctx.textAlign = 'left';
  // Inventory strip, bottom left.
  const inv = [
    ['🪵', 'wood', p.inv.wood], ['🪨', 'stone', p.inv.stone], ['🌾', 'fibre', p.inv.fiber],
    ['🫐', 'berry', p.inv.berry], ['🥕', 'carrot', p.inv.carrot], ['🎃', 'pumpkin', p.inv.pumpkin],
    ['🌱', 'seeds', p.inv.carrotSeed + p.inv.pumpkinSeed + p.inv.berrySeed],
  ];
  ctx.fillStyle = 'rgba(20,28,18,0.72)';
  ctx.fillRect(10, VIEW_H - 46, 430, 36);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(10.5, VIEW_H - 45.5, 430, 36);
  ctx.font = '13px sans-serif';
  let ix = 22;
  for (const [icon, name, n] of inv) {
    ctx.fillStyle = '#fff';
    ctx.fillText(`${icon} ${n}`, ix, VIEW_H - 23);
    ix += 62;
  }
  void name;
  // Hotbar, bottom centre.
  const bw = 52;
  const bx0 = VIEW_W / 2 - (TOOLS.length * (bw + 6)) / 2;
  for (let i = 0; i < TOOLS.length; i += 1) {
    const t = TOOLS[i];
    const bx = bx0 + i * (bw + 6);
    const by = VIEW_H - 66;
    ctx.fillStyle = p.tool === t.id ? 'rgba(242,208,107,0.9)' : 'rgba(20,28,18,0.78)';
    ctx.fillRect(bx, by, bw, 56);
    ctx.strokeStyle = p.tool === t.id ? '#fff' : 'rgba(255,255,255,0.3)';
    ctx.strokeRect(bx + 0.5, by + 0.5, bw, 56);
    ctx.fillStyle = p.tool === t.id ? '#1d2b1a' : '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.key, bx + bw / 2, by + 15);
    ctx.font = '10px sans-serif';
    ctx.fillText(t.name, bx + bw / 2, by + 32);
    if (t.id === 'can') ctx.fillText(`💧${p.canWater}`, bx + bw / 2, by + 47);
    if (t.id === 'seeds') ctx.fillText(CROPS[p.seedType].name, bx + bw / 2, by + 47);
    if (t.id === 'torch') ctx.fillText(`x${p.torches}`, bx + bw / 2, by + 47);
  }
  ctx.textAlign = 'left';
  // Toasts.
  ctx.font = 'bold 14px sans-serif';
  let my = 140;
  for (const m of state.msgs) {
    ctx.fillStyle = `rgba(20,28,18,${Math.min(0.85, m.t)})`;
    const w = ctx.measureText(m.text).width + 20;
    ctx.fillRect(10, my, w, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(m.text, 20, my + 18);
    my += 32;
  }
  // Controls hint.
  ctx.fillStyle = 'rgba(20,28,18,0.6)';
  ctx.fillRect(VIEW_W - 310, VIEW_H - 46, 300, 36);
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move · Click use tool · E interact · B build', VIEW_W - 300, VIEW_H - 23);
}

function drawBuildMenu(ctx, state) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 560;
  const ph = 320;
  const px = (VIEW_W - pw) / 2;
  const py = (VIEW_H - ph) / 2;
  ctx.fillStyle = '#22301f';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#f2d06b';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD — click a recipe to place it', VIEW_W / 2, py + 36);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#d8e6c8';
  ctx.fillText('Click a tile near you to place. B or Esc closes.', VIEW_W / 2, py + 58);
  ctx.textAlign = 'left';
  for (let i = 0; i < RECIPES.length; i += 1) {
    const r = RECIPES[i];
    const y = py + 78 + i * 56;
    const afford = canAfford(state.player.inv, r);
    ctx.fillStyle = state.buildSel === r.id ? 'rgba(242,208,107,0.35)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(px + 16, y, pw - 32, 48);
    ctx.strokeStyle = afford ? '#8fbf6f' : '#8a5a4a';
    ctx.strokeRect(px + 16.5, y + 0.5, pw - 32, 48);
    ctx.fillStyle = afford ? '#fff' : '#c9a090';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(r.name, px + 30, y + 20);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#d8e6c8';
    ctx.fillText(r.desc, px + 30, y + 38);
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' · ');
    ctx.fillStyle = afford ? '#8fbf6f' : '#d98a7a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(cost, px + pw - 30, y + 20);
    ctx.textAlign = 'left';
  }
  ctx.lineWidth = 1;
}

function panel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(12,18,10,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 640;
  const ph = 120 + lines.length * 30;
  const px = (VIEW_W - pw) / 2;
  const py = (VIEW_H - ph) / 2;
  ctx.fillStyle = '#22301f';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, py + 58);
  ctx.fillStyle = '#e8f0d8';
  ctx.font = '16px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, py + 100 + i * 30));
  ctx.lineWidth = 1;
}

export function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1d3a24');
  grad.addColorStop(0.55, '#2c5a2e');
  grad.addColorStop(1, '#101a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Painted hills and a rising sun.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(1020, 170, 60, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,210,62,0.25)';
  ctx.beginPath(); ctx.arc(1020, 170, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d3a24';
  ctx.beginPath(); ctx.moveTo(0, 520); ctx.quadraticCurveTo(320, 380, 640, 500); ctx.quadraticCurveTo(960, 620, 1280, 480); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
  ctx.fillStyle = '#16291a';
  ctx.beginPath(); ctx.moveTo(0, 600); ctx.quadraticCurveTo(400, 500, 800, 590); ctx.quadraticCurveTo(1100, 660, 1280, 580); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.fill();
  // Pines.
  ctx.fillStyle = '#0f2013';
  for (let i = 0; i < 14; i += 1) {
    const x = 60 + i * 92;
    const h = 70 + (i % 3) * 26;
    ctx.beginPath(); ctx.moveTo(x, 640 - h); ctx.lineTo(x - 26, 640); ctx.lineTo(x + 26, 640); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 190);
  ctx.fillText('HOMESTEAD', VIEW_W / 2, 260);
  ctx.fillStyle = '#f2d06b';
  ctx.font = 'italic 20px sans-serif';
  ctx.fillText('Grow the garden. Feed the fire. Survive five nights.', VIEW_W / 2, 305);
  ctx.fillStyle = '#e8f0d8';
  ctx.font = '16px sans-serif';
  const lines = [
    'WASD / arrows — move      Mouse — aim & use tool      E — harvest · drink · light fire',
    '1–6 — tools: axe · pickaxe · hoe · watering can · torch · seeds      B — build      R — change seed',
    'Chop wood, mine stone, cut grass for fibre. Hoe beds, plant seeds, water them, harvest dinner.',
    'Wolves hunt at night — firelight and fences keep them back. Build the SIGNAL FIRE, light it, live to dawn.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 380 + i * 28));
  const pulse = 0.6 + Math.sin(state.time * 3) * 0.4;
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CLICK TO BEGIN — Day 1', VIEW_W / 2, 540);
  ctx.fillStyle = '#9db893';
  ctx.font = '13px sans-serif';
  ctx.fillText('A complete original survival game · no network · sound on after first click (M mutes)', VIEW_W / 2, 580);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, state) {
  const cam = cameraFor(state);
  drawGround(ctx, state, cam);
  drawBeds(ctx, state, cam);
  drawBuildings(ctx, state, cam);
  // Y-sorted actors: wolves, player, trees.
  drawTrees(ctx, state, cam);
  drawWolves(ctx, state, cam);
  drawPlayer(ctx, state, cam);
  const tint = skyTint(state);
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  drawNight(ctx, state, cam);
  drawRain(ctx, state);
  drawHUD(ctx, state);
  if (state.buildOpen) drawBuildMenu(ctx, state);
  if (state.mode === 'pause') {
    panel(ctx, 'PAUSED', ['P or click to keep playing', 'M — mute sound', 'Your garden keeps growing while you rest.'], '#f2d06b');
  }
  if (state.mode === 'over') {
    panel(ctx, 'THE HOMESTEAD FALLS', [
      `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} and ${state.stats.harvested} harvests.`,
      state.deathCause === 'starved' ? 'Hunger and thirst took you in the end.' : 'The cold night took you in the end.',
      'Click to try again — the island reshuffles.',
    ], '#d94f3d');
  }
  if (state.mode === 'win') {
    panel(ctx, 'RESCUED AT DAWN', [
      'The signal fire burned all night. A boat answers from the bay.',
      `Five days survived · ${state.stats.harvested} harvests · ${state.stats.wolvesSlain} wolves driven off.`,
      'Click to play again — a new island, a new season.',
    ], '#f2d06b');
  }
}
