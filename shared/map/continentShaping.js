import { isGridMargin, neighborIndex } from './hexGrid.js';
import { PriorityQueue } from './priorityQueue.js';

function countLandNeighbors(grid, land, cell) {
  let count = 0;
  for (let direction = 0; direction < 6; direction += 1) {
    const neighbor = neighborIndex(grid, cell, direction);
    if (neighbor >= 0 && land[neighbor]) count += 1;
  }
  return count;
}

// Celijski automat: uklanja tanke jezicke i popunjava uske uvale uz obalu.
function smoothCoast(grid, land, margin, iterations = 2) {
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const flips = [];
    for (let cell = 0; cell < grid.size; cell += 1) {
      const neighbors = countLandNeighbors(grid, land, cell);
      if (land[cell] && neighbors <= 2) flips.push(cell);
      if (!land[cell] && neighbors >= 4 && !isGridMargin(grid, cell, margin)) flips.push(cell);
    }
    flips.forEach((cell) => {
      land[cell] = land[cell] ? 0 : 1;
    });
  }
}

function keepLargestLandComponent(grid, land) {
  const component = new Int32Array(grid.size).fill(-1);
  const sizes = [];

  for (let start = 0; start < grid.size; start += 1) {
    if (!land[start] || component[start] >= 0) continue;
    const id = sizes.length;
    const stack = [start];
    component[start] = id;
    let size = 0;
    while (stack.length > 0) {
      const cell = stack.pop();
      size += 1;
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = neighborIndex(grid, cell, direction);
        if (neighbor < 0 || !land[neighbor] || component[neighbor] >= 0) continue;
        component[neighbor] = id;
        stack.push(neighbor);
      }
    }
    sizes.push(size);
  }

  const keep = sizes.indexOf(Math.max(...sizes));
  let count = 0;
  for (let cell = 0; cell < grid.size; cell += 1) {
    if (land[cell] && component[cell] !== keep) land[cell] = 0;
    if (land[cell]) count += 1;
  }
  return count;
}

// Dopunjava kopno uz obalu (najjeftinije celije, pa one sa vise kopnenih suseda).
function growToCount(grid, land, cost, margin, landCount, targetCount) {
  const queue = new PriorityQueue();
  const queued = new Uint8Array(grid.size);
  const priority = (cell) => cost[cell] - countLandNeighbors(grid, land, cell) * 0.05;
  const enqueueNeighbors = (cell) => {
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      if (neighbor < 0 || land[neighbor] || queued[neighbor] || isGridMargin(grid, neighbor, margin)) continue;
      queued[neighbor] = 1;
      queue.push(neighbor, priority(neighbor));
    }
  };

  for (let cell = 0; cell < grid.size; cell += 1) {
    if (land[cell]) enqueueNeighbors(cell);
  }

  let count = landCount;
  while (count < targetCount && queue.size > 0) {
    const cell = queue.pop();
    if (land[cell]) continue;
    land[cell] = 1;
    count += 1;
    enqueueNeighbors(cell);
  }
  return count;
}

export { growToCount, keepLargestLandComponent, smoothCoast };
