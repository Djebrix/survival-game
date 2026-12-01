// Crafting and building: recipes turn gathered wood, stone and fibre into
// the things that keep you alive at night. Campfires warm and light; fences
// hold wolves back; the signal fire is the way home.

export const RECIPES = [
  {
    id: 'campfire', name: 'Campfire', desc: 'Light + warmth. Wolves keep their distance.',
    cost: { wood: 8, stone: 4 }, place: true,
  },
  {
    id: 'fence', name: 'Fence', desc: 'A stout barrier. Wolves cannot cross it.',
    cost: { wood: 4 }, place: true,
  },
  {
    id: 'torch', name: 'Torch', desc: 'Carry light. Swing it to scare wolves off.',
    cost: { wood: 2, fiber: 1 }, place: false,
  },
  {
    id: 'signal', name: 'Signal Fire', desc: 'Light it and live to dawn — rescue comes.',
    cost: { wood: 20, stone: 10, fiber: 6 }, place: true,
  },
];

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (inv[k] || 0) >= v);
}

export function payCost(inv, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) inv[k] -= v;
}

export function buildingAt(buildings, tx, ty) {
  return buildings.find((b) => b.tx === tx && b.ty === ty) || null;
}

export function campfireLightRadius(b) {
  return b.kind === 'signal' ? 190 : 150;
}

// Is the point (px, py) inside the warm light of any lit fire?
export function nearLitFire(buildings, px, py) {
  for (const b of buildings) {
    if ((b.kind === 'campfire' || b.kind === 'signal') && b.lit) {
      const dx = px - (b.tx * 32 + 16);
      const dy = py - (b.ty * 32 + 16);
      if (dx * dx + dy * dy < campfireLightRadius(b) ** 2) return true;
    }
  }
  return false;
}
