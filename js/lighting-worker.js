import { height } from './terrain.js';

const LIGHT_R = 12;
const LIGHT_DIM = LIGHT_R * 2 + 1; // 25
const ATLAS_SIZE = LIGHT_DIM * 5;  // 125
const MIN_Y = -64;

function buildEditLookup(localEdits) {
  const map = new Map();
  if (localEdits) {
    for (let i = 0; i < localEdits.length; i += 4) {
      map.set(`${localEdits[i]},${localEdits[i + 1]},${localEdits[i + 2]}`, localEdits[i + 3] === 1);
    }
  }
  return map;
}

function createSolidSampler(editMap, ox, oy, oz) {
  const hCache = new Int16Array(LIGHT_DIM * LIGHT_DIM);
  for (let lx = 0; lx < LIGHT_DIM; lx++) {
    const wx = ox + lx - LIGHT_R;
    for (let lz = 0; lz < LIGHT_DIM; lz++) {
      hCache[lx * LIGHT_DIM + lz] = height(wx, oz + lz - LIGHT_R);
    }
  }
  const hasEdits = editMap.size > 0;
  return (lx, ly, lz) => {
    const wy = oy + ly - LIGHT_R;
    if (wy < MIN_Y) return false;
    const wx = ox + lx - LIGHT_R;
    const wz = oz + lz - LIGHT_R;
    if (hasEdits) {
      const k = `${wx},${wy},${wz}`;
      if (editMap.has(k)) return editMap.get(k);
    }
    return wy <= hCache[lx * LIGHT_DIM + lz];
  };
}

function hasLineOfSight(solid, tx, ty, tz) {
  const dx = tx - LIGHT_R;
  const dy = ty - LIGHT_R;
  const dz = tz - LIGHT_R;
  let ix = LIGHT_R;
  let iy = LIGHT_R;
  let iz = LIGHT_R;
  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;
  const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : 1e9;
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : 1e9;
  const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : 1e9;
  let tMaxX = stepX !== 0 ? 0.5 * tDeltaX : 1e9;
  let tMaxY = stepY !== 0 ? 0.5 * tDeltaY : 1e9;
  let tMaxZ = stepZ !== 0 ? 0.5 * tDeltaZ : 1e9;

  for (let steps = 0; steps < 48; steps++) {
    if (ix === tx && iy === ty && iz === tz) return true;
    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        ix += stepX;
        tMaxX += tDeltaX;
      } else {
        iz += stepZ;
        tMaxZ += tDeltaZ;
      }
    } else if (tMaxY < tMaxZ) {
      iy += stepY;
      tMaxY += tDeltaY;
    } else {
      iz += stepZ;
      tMaxZ += tDeltaZ;
    }
    if (ix === tx && iy === ty && iz === tz) return true;
    if (ix < 0 || ix >= LIGHT_DIM || iy < 0 || iy >= LIGHT_DIM || iz < 0 || iz >= LIGHT_DIM) return false;
    if (solid[(ix * LIGHT_DIM + iy) * LIGHT_DIM + iz]) return false;
  }
  return true;
}

self.onmessage = ({ data }) => {
  const { jobId, ox, oy, oz, localEdits } = data;
  try {
    const editMap = buildEditLookup(localEdits);
    const isSolid = createSolidSampler(editMap, ox, oy, oz);
    const cellCount = LIGHT_DIM * LIGHT_DIM * LIGHT_DIM;
    const solid = new Uint8Array(cellCount);
    const distMap = new Int8Array(cellCount);
    distMap.fill(-1);

    for (let lx = 0; lx < LIGHT_DIM; lx++) {
      for (let ly = 0; ly < LIGHT_DIM; ly++) {
        const base = (lx * LIGHT_DIM + ly) * LIGHT_DIM;
        for (let lz = 0; lz < LIGHT_DIM; lz++) {
          if (isSolid(lx, ly, lz)) solid[base + lz] = 1;
        }
      }
    }

    // 3D BFS through open air only so light wraps naturally around corners and never leaks through walls.
    const queue = new Int32Array(cellCount);
    let qHead = 0;
    let qTail = 0;
    const startIdx = (LIGHT_R * LIGHT_DIM + LIGHT_R) * LIGHT_DIM + LIGHT_R;
    if (!solid[startIdx]) {
      distMap[startIdx] = 0;
      queue[qTail++] = startIdx;
    }

    const strideX = LIGHT_DIM * LIGHT_DIM;
    const strideY = LIGHT_DIM;
    const maxAirSteps = LIGHT_R + 2;

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const d = distMap[idx];
      if (d >= maxAirSteps) continue;
      const nd = d + 1;
      const lx = Math.floor(idx / strideX);
      const rem = idx - lx * strideX;
      const ly = Math.floor(rem / strideY);
      const lz = rem - ly * strideY;

      if (lx + 1 < LIGHT_DIM) { const ni = idx + strideX; if (!solid[ni] && distMap[ni] === -1) { distMap[ni] = nd; queue[qTail++] = ni; } }
      if (lx - 1 >= 0)        { const ni = idx - strideX; if (!solid[ni] && distMap[ni] === -1) { distMap[ni] = nd; queue[qTail++] = ni; } }
      if (ly + 1 < LIGHT_DIM) { const ni = idx + strideY; if (!solid[ni] && distMap[ni] === -1) { distMap[ni] = nd; queue[qTail++] = ni; } }
      if (ly - 1 >= 0)        { const ni = idx - strideY; if (!solid[ni] && distMap[ni] === -1) { distMap[ni] = nd; queue[qTail++] = ni; } }
      if (lz + 1 < LIGHT_DIM) { const ni = idx + 1;       if (!solid[ni] && distMap[ni] === -1) { distMap[ni] = nd; queue[qTail++] = ni; } }
      if (lz - 1 >= 0)        { const ni = idx - 1;       if (!solid[ni] && distMap[ni] === -1) { distMap[ni] = nd; queue[qTail++] = ni; } }
    }

    // Pack into a 125x125 RGBA DataTexture atlas (5x5 slices of 25x25).
    // R = direct ray-cast line-of-sight visibility (sharp shadows behind blocks/walls)
    // G = indirect air-path bounce light (soft wrap-around glow; 0 when sealed off)
    const atlas = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
    for (let i = 0; i < qTail; i++) {
      const idx = queue[i];
      const airDist = distMap[idx];
      const lx = Math.floor(idx / strideX);
      const rem = idx - lx * strideX;
      const ly = Math.floor(rem / strideY);
      const lz = rem - ly * strideY;

      const d2 = (lx - LIGHT_R) ** 2 + (ly - LIGHT_R) ** 2 + (lz - LIGHT_R) ** 2;
      if (d2 > LIGHT_R * LIGHT_R) continue;

      const bounce = Math.max(0, 1 - airDist / (maxAirSteps + 0.5));
      const direct = hasLineOfSight(solid, lx, ly, lz) ? 255 : 0;

      const sx = ly % 5;
      const sy = Math.floor(ly / 5);
      const px = sx * LIGHT_DIM + lx;
      const py = sy * LIGHT_DIM + lz;
      const outIdx = (py * ATLAS_SIZE + px) * 4;
      atlas[outIdx] = direct;
      atlas[outIdx + 1] = Math.round(bounce * bounce * 255);
      atlas[outIdx + 2] = 0;
      atlas[outIdx + 3] = 255;
    }

    self.postMessage({ jobId, ox, oy, oz, atlas }, [atlas.buffer]);
  } catch (err) {
    self.postMessage({ jobId, error: String((err && err.message) || err) });
  }
};
