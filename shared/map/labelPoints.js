import { cellCenterX, cellCenterY, neighborIndex } from './hexGrid.js';

// Tacka za ime drzave: celija najudaljenija od granice drzave.
function resolveLabelPoints(grid, cells, keyOfCell) {
  const distance = new Map();
  const queue = [];

  for (const cell of cells) {
    const owner = keyOfCell(cell);
    if (owner < 0) continue;
    let onBoundary = false;
    for (let direction = 0; direction < 6 && !onBoundary; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      onBoundary = neighbor < 0 || keyOfCell(neighbor) !== owner;
    }
    if (onBoundary) {
      distance.set(cell, 0);
      queue.push(cell);
    }
  }

  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      if (neighbor < 0 || distance.has(neighbor) || keyOfCell(neighbor) !== keyOfCell(cell)) continue;
      distance.set(neighbor, distance.get(cell) + 1);
      queue.push(neighbor);
    }
  }

  const best = new Map();
  for (const cell of cells) {
    const owner = keyOfCell(cell);
    if (owner < 0) continue;
    const entry = best.get(owner) ?? { cell, depth: -1, count: 0 };
    const depth = distance.get(cell) ?? 0;
    entry.count += 1;
    if (depth > entry.depth) {
      entry.cell = cell;
      entry.depth = depth;
    }
    best.set(owner, entry);
  }

  return new Map([...best].map(([owner, entry]) => [owner, {
    x: cellCenterX(grid, entry.cell),
    y: cellCenterY(grid, entry.cell),
    depth: entry.depth,
    cellCount: entry.count
  }]));
}

export { resolveLabelPoints };
