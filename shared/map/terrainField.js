import { createDomainContext } from './domainContext.js';
import { createHexGrid } from './hexGrid.js';
import { PriorityQueue } from './priorityQueue.js';
import { deriveIntegerSeed } from './prng.js';
import { fractalNoise } from './valueNoise.js';

// Kozmeticki teren (REQ-SW-336): udaljenost od mora, visina i tok vode ka obali. Ne utice na igru.
const HEIGHT_DISTANCE_WEIGHT = 0.45;
const HEIGHT_NOISE_WEIGHT = 0.55;
const HEIGHT_NOISE_SCALE = 0.08;

function isCoastal(domain, local) {
  for (let direction = 0; direction < 6; direction += 1) {
    if (domain.neighbors[local * 6 + direction] < 0) return true;
  }
  return false;
}

function computeCoastDistance(domain) {
  const distance = new Int32Array(domain.count).fill(-1);
  const queue = [];
  for (let local = 0; local < domain.count; local += 1) {
    if (!isCoastal(domain, local)) continue;
    distance[local] = 0;
    queue.push(local);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const local = queue[head];
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor < 0 || distance[neighbor] >= 0) continue;
      distance[neighbor] = distance[local] + 1;
      queue.push(neighbor);
    }
  }
  return distance;
}

// Priority-flood od obale: voda tece dolinama (najniza dostupna celija prva), pa tokovi vijugaju i
// granaju se kao slivovi. downstream[local] je sledeca celija (-1 more), flowLength broj celija do mora.
function computeDrainage(domain, height) {
  const downstream = new Int32Array(domain.count).fill(-1);
  const flowLength = new Int32Array(domain.count);
  const filled = new Float64Array(domain.count);
  const seen = new Uint8Array(domain.count);
  const queue = new PriorityQueue();
  for (let local = 0; local < domain.count; local += 1) {
    if (!isCoastal(domain, local)) continue;
    seen[local] = 1;
    filled[local] = height[local];
    flowLength[local] = 1;
    queue.push(local, height[local]);
  }
  while (queue.size > 0) {
    const local = queue.pop();
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor < 0 || seen[neighbor]) continue;
      seen[neighbor] = 1;
      downstream[neighbor] = local;
      flowLength[neighbor] = flowLength[local] + 1;
      filled[neighbor] = Math.max(height[neighbor], filled[local]);
      queue.push(neighbor, filled[neighbor]);
    }
  }
  return { downstream, flowLength };
}

// Smer ka moru za obalnu celiju (za usce rijeke); -1 ako celija nije obalna.
function resolveSeaDirection(domain, local) {
  for (let direction = 0; direction < 6; direction += 1) {
    if (domain.neighbors[local * 6 + direction] < 0) return direction;
  }
  return -1;
}

// seed: seed detalja (podesavanje "Novi izgled"), inace seed mape.
function buildTerrainField(map, seed = map.seed) {
  const grid = createHexGrid(map.cols, map.rows);
  const domain = createDomainContext(grid, map.landCells);
  const coastDistance = computeCoastDistance(domain);
  const maxDistance = coastDistance.reduce((max, value) => Math.max(max, value), 1);
  const noiseSeed = deriveIntegerSeed(seed, 'terrain-height');
  const height = new Float64Array(domain.count);
  for (let local = 0; local < domain.count; local += 1) {
    const noise = fractalNoise(domain.x[local] * HEIGHT_NOISE_SCALE, domain.y[local] * HEIGHT_NOISE_SCALE, noiseSeed);
    height[local] = HEIGHT_DISTANCE_WEIGHT * (coastDistance[local] / maxDistance) + HEIGHT_NOISE_WEIGHT * noise;
  }
  return {
    seed,
    grid,
    domain,
    landSet: new Set(map.landCells.map(Number)),
    coastDistance,
    maxDistance,
    height,
    ...computeDrainage(domain, height)
  };
}

export { buildTerrainField, resolveSeaDirection };
