import { cellCenterX, cellCenterY, createHexGrid, gridBounds, isGridMargin, neighborIndex } from './hexGrid.js';
import { PriorityQueue } from './priorityQueue.js';
import { deriveIntegerSeed } from './prng.js';
import { fractalNoise } from './valueNoise.js';
import { fillLakesAndTrim } from './continentCleanup.js';
import { growToCount, keepLargestLandComponent, smoothCoast } from './continentShaping.js';

const GRID_AREA_FACTOR = 3.2;
const GRID_MARGIN = 2;

function resolveGridDimensions(landCellCount) {
  const total = Math.max(96, Math.ceil(landCellCount * GRID_AREA_FACTOR));
  const rows = Math.max(8, Math.round(Math.sqrt(total / 1.386)));
  const cols = Math.max(8, Math.ceil(total / rows));
  return { cols: cols + GRID_MARGIN * 2, rows: rows + GRID_MARGIN * 2 };
}

// Cena rasta kopna: elipticna udaljenost od centra, izoblicena sumom za zalive i poluostrva.
function buildGrowthCost(grid, seed) {
  const noiseSeed = deriveIntegerSeed(seed, 'continent');
  const warpSeedX = deriveIntegerSeed(seed, 'continent-warp-x');
  const warpSeedY = deriveIntegerSeed(seed, 'continent-warp-y');
  const bounds = gridBounds(grid);
  const scale = Math.max(bounds.width, bounds.height);
  const frequency = 3.4 / scale;
  const warpFrequency = 2 / scale;
  const cost = new Float64Array(grid.size);

  for (let index = 0; index < grid.size; index += 1) {
    if (isGridMargin(grid, index, GRID_MARGIN)) {
      cost[index] = Infinity;
      continue;
    }

    const x = cellCenterX(grid, index);
    const y = cellCenterY(grid, index);
    const warpX = fractalNoise(x * warpFrequency, y * warpFrequency, warpSeedX, 3) - 0.5;
    const warpY = fractalNoise(x * warpFrequency, y * warpFrequency, warpSeedY, 3) - 0.5;
    const rawX = (x - bounds.width / 2) / (bounds.width / 2);
    const rawY = (y - bounds.height / 2) / (bounds.height / 2);
    const dx = rawX + warpX * 0.7;
    const dy = rawY + warpY * 0.7;
    const noise = fractalNoise(x * frequency, y * frequency, noiseSeed, 5);
    const edge = Math.sqrt(rawX * rawX + rawY * rawY);
    const edgePenalty = edge > 0.72 ? 40 * (edge - 0.72) ** 2 : 0;
    cost[index] = Math.sqrt(dx * dx + dy * dy) * (0.3 + 1.4 * noise) + edgePenalty;
  }

  return cost;
}

function findCenterCell(grid) {
  const row = Math.floor(grid.rows / 2);
  return row * grid.cols + Math.floor(grid.cols / 2);
}

function growLand(grid, cost, landCellCount) {
  const land = new Uint8Array(grid.size);
  const queued = new Uint8Array(grid.size);
  const queue = new PriorityQueue();
  const start = findCenterCell(grid);
  let landCount = 0;
  queue.push(start, cost[start]);
  queued[start] = 1;

  while (queue.size > 0 && landCount < landCellCount) {
    const cell = queue.pop();
    land[cell] = 1;
    landCount += 1;

    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      if (neighbor < 0 || queued[neighbor] || cost[neighbor] === Infinity) continue;
      queued[neighbor] = 1;
      queue.push(neighbor, cost[neighbor]);
    }
  }

  return land;
}

function generateContinent({ seed, landCellCount }) {
  const count = Math.max(1, Math.round(landCellCount));
  const { cols, rows } = resolveGridDimensions(count);
  const grid = createHexGrid(cols, rows);
  const cost = buildGrowthCost(grid, seed);
  const land = growLand(grid, cost, count);
  smoothCoast(grid, land, GRID_MARGIN);
  const kept = keepLargestLandComponent(grid, land);
  growToCount(grid, land, cost, GRID_MARGIN, kept, count);
  fillLakesAndTrim(grid, land, cost, count);
  const landCells = [];

  for (let index = 0; index < grid.size; index += 1) {
    if (land[index]) landCells.push(index);
  }

  return { seed: String(seed), cols, rows, landCells };
}

export { generateContinent, resolveGridDimensions };
