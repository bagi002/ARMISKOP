import { cellCenterX, cellCenterY, createHexGrid, neighborIndex } from './hexGrid.js';
import { resolveLabelPoints } from './labelPoints.js';

const CELL_SPACING = Math.sqrt(3);
const CAPITAL_DEPTH_CAP = 6;
const CAPITAL_OFFSET_MIN = 1.5;
const CAPITAL_OFFSET_MAX = 4;
const CAPITAL_OFFSET_PENALTY = 0.8;
const SPREAD_DISTANCE_CAP = 12;
const INTERIOR_DEPTH_CAP = 3;
const INTERIOR_WEIGHT = 0.6;

// Udaljenost celije od granice sopstvene drzave (0 = granicna celija).
function computeBorderDepths(grid, cells, keyOfCell) {
  const depths = new Map();
  const queue = [];

  for (const cell of cells) {
    const owner = keyOfCell(cell);
    let onBoundary = false;
    for (let direction = 0; direction < 6 && !onBoundary; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      onBoundary = neighbor < 0 || keyOfCell(neighbor) !== owner;
    }
    if (onBoundary) {
      depths.set(cell, 0);
      queue.push(cell);
    }
  }

  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      if (neighbor < 0 || depths.has(neighbor) || keyOfCell(neighbor) !== keyOfCell(cell)) continue;
      depths.set(neighbor, depths.get(cell) + 1);
      queue.push(neighbor);
    }
  }

  return depths;
}

function distanceInCells(grid, cell, point) {
  return Math.hypot(cellCenterX(grid, cell) - point.x, cellCenterY(grid, cell) - point.y) / CELL_SPACING;
}

function pickBestCell(candidates, taken, score) {
  let best = -1;
  let bestScore = -Infinity;
  for (const cell of candidates) {
    if (taken.has(cell)) continue;
    const value = score(cell);
    if (value > bestScore + 1e-9) {
      best = cell;
      bestScore = value;
    }
  }
  return best;
}

function placeOwnerCities(grid, ownerCells, depths, label, count) {
  let maxDepth = 0;
  ownerCells.forEach((cell) => {
    maxDepth = Math.max(maxDepth, depths.get(cell) ?? 0);
  });
  const offset = Math.min(CAPITAL_OFFSET_MAX, Math.max(CAPITAL_OFFSET_MIN, maxDepth * 0.5));
  const taken = new Set();
  const points = [label];
  const placed = [];
  const depthOf = (cell) => depths.get(cell) ?? 0;

  const capital = pickBestCell(ownerCells, taken, (cell) => (
    Math.min(depthOf(cell), CAPITAL_DEPTH_CAP)
    - CAPITAL_OFFSET_PENALTY * Math.abs(distanceInCells(grid, cell, label) - offset)
  ));
  if (capital < 0) return placed;
  taken.add(capital);
  placed.push(capital);
  points.push({ x: cellCenterX(grid, capital), y: cellCenterY(grid, capital) });

  while (placed.length < count) {
    const next = pickBestCell(ownerCells, taken, (cell) => {
      const nearest = points.reduce((min, point) => Math.min(min, distanceInCells(grid, cell, point)), Infinity);
      return Math.min(nearest, SPREAD_DISTANCE_CAP) + INTERIOR_WEIGHT * Math.min(depthOf(cell), INTERIOR_DEPTH_CAP);
    });
    if (next < 0) break;
    taken.add(next);
    placed.push(next);
    points.push({ x: cellCenterX(grid, next), y: cellCenterY(grid, next) });
  }

  return placed;
}

// Deterministicki polozaji gradova: owners[i] je vlasnik celije cells[i],
// counts: Map vlasnik -> broj gradova. Vraca Map vlasnik -> [celija], glavni grad prvi.
function placeCities({ cols, rows, cells, owners, counts }) {
  const grid = createHexGrid(cols, rows);
  const ownerByCell = new Map();
  cells.forEach((cell, index) => {
    if (owners[index] !== null && owners[index] !== undefined) ownerByCell.set(cell, owners[index]);
  });
  const keyOfCell = (cell) => (ownerByCell.has(cell) ? ownerByCell.get(cell) : -1);
  const ownedCells = cells.filter((cell) => ownerByCell.has(cell));
  const depths = computeBorderDepths(grid, ownedCells, keyOfCell);
  const labels = resolveLabelPoints(grid, ownedCells, keyOfCell);
  const cellsByOwner = new Map();
  ownedCells.forEach((cell) => {
    const owner = ownerByCell.get(cell);
    if (!counts.has(owner)) return;
    if (!cellsByOwner.has(owner)) cellsByOwner.set(owner, []);
    cellsByOwner.get(owner).push(cell);
  });

  const result = new Map();
  cellsByOwner.forEach((ownerCells, owner) => {
    const count = Math.min(ownerCells.length, Math.max(0, counts.get(owner) ?? 0));
    const label = labels.get(owner);
    result.set(owner, count > 0 && label ? placeOwnerCities(grid, ownerCells, depths, label, count) : []);
  });
  return result;
}

// Rucno pomereni gradovi: vazeca celija (u drzavi, nezauzeta) ima prednost, ostali
// zadrzavaju automatski polozaj ili dobijaju prvu slobodnu celiju drzave.
function resolveCityCells(autoCells, overrides = [], ownedCells = []) {
  const owned = new Set(ownedCells);
  const used = new Set();
  const cells = new Array(autoCells.length);

  autoCells.forEach((_, index) => {
    const cell = overrides[index];
    if (Number.isInteger(cell) && owned.has(cell) && !used.has(cell)) {
      cells[index] = cell;
      used.add(cell);
    }
  });

  autoCells.forEach((autoCell, index) => {
    if (cells[index] !== undefined) return;
    const cell = used.has(autoCell) ? ownedCells.find((candidate) => !used.has(candidate)) : autoCell;
    if (cell === undefined) return;
    cells[index] = cell;
    used.add(cell);
  });

  return cells;
}

function listCellsOfOwner(cells, owners, owner) {
  return cells.filter((_, index) => owners[index] === owner);
}

function countCellsByOwner(owners) {
  const counts = new Map();
  owners.forEach((owner) => counts.set(owner, (counts.get(owner) ?? 0) + 1));
  return counts;
}

export { countCellsByOwner, listCellsOfOwner, placeCities, resolveCityCells };
