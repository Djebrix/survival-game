// Garden beds and crops: hoe a grass tile to till a bed, plant a seed, keep
// the soil watered with the can, and harvest when ripe. A ripe crop left
// unharvested keeps; a dry bed grows at a quarter speed.

export const CROPS = {
  carrot: { name: 'Carrot', growTime: 45, food: 22, seedYield: 1, color: '#e8823a', leaf: '#4da34d' },
  pumpkin: { name: 'Pumpkin', growTime: 90, food: 45, seedYield: 1, color: '#e89b1e', leaf: '#3f8f3f' },
  berry: { name: 'Moonberry', growTime: 60, food: 16, seedYield: 2, color: '#8a5fd6', leaf: '#5da85d' },
};

export function bedAt(beds, tx, ty) {
  return beds.find((b) => b.tx === tx && b.ty === ty) || null;
}

export function tillBed(beds, tx, ty) {
  const bed = { tx, ty, crop: null, water: 0 };
  beds.push(bed);
  return bed;
}

// Growth stage: 0 seed, 1 sprout, 2 growing, 3 ripe.
export function cropStage(crop) {
  if (!crop) return -1;
  if (crop.growth < 0.25) return 0;
  if (crop.growth < 0.55) return 1;
  if (crop.growth < 1) return 2;
  return 3;
}

export function plantSeed(bed, type) {
  if (bed.crop) return false;
  bed.crop = { type, growth: 0 };
  bed.water = Math.max(bed.water, 0.4);
  return true;
}

export function waterBed(bed) {
  bed.water = 1;
}

export function updateBeds(beds, dt, raining) {
  for (const bed of beds) {
    if (raining) bed.water = Math.min(1, bed.water + dt * 0.05);
    else bed.water = Math.max(0, bed.water - dt * 0.008);
    if (bed.crop && bed.crop.growth < 1) {
      const wet = bed.water > 0.15;
      const rate = (wet ? 1 : 0.25) / CROPS[bed.crop.type].growTime;
      bed.crop.growth = Math.min(1, bed.crop.growth + rate * dt);
    }
  }
}

export function harvestBed(bed) {
  if (!bed.crop || cropStage(bed.crop) < 3) return null;
  const type = bed.crop.type;
  bed.crop = null;
  return type;
}
