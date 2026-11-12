import { SQRT3, cellCenterX, cellCenterY, neighborIndex } from '../map/hexGrid.js';
import { PriorityQueue } from '../map/priorityQueue.js';

// Najkraci put po dozvoljenim celijama (REQ-SW-348): A* na hex mrezi, korak 1, teren ne utice.
function hexDistance(grid, from, to) {
  return Math.hypot(cellCenterX(grid, from) - cellCenterX(grid, to), cellCenterY(grid, from) - cellCenterY(grid, to)) / SQRT3;
}

// Vraca [od, ..., do] ili null; polazna celija ne mora biti dozvoljena (jedinica moze stajati na
// celiji koja je u medjuvremenu promijenila vlasnika).
function findHexPath(grid, fromCell, toCell, isAllowed, maxNodes = grid.size) {
  if (fromCell === toCell) return [fromCell];
  if (!isAllowed(toCell)) return null;
  const cameFrom = new Map([[fromCell, -1]]);
  const cost = new Map([[fromCell, 0]]);
  const queue = new PriorityQueue();
  queue.push(fromCell, hexDistance(grid, fromCell, toCell));
  let visited = 0;
  while (queue.size > 0 && visited < maxNodes) {
    const cell = queue.pop();
    visited += 1;
    if (cell === toCell) break;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(grid, cell, direction);
      if (next < 0 || !isAllowed(next)) continue;
      const nextCost = cost.get(cell) + 1;
      if (nextCost >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, nextCost);
      cameFrom.set(next, cell);
      queue.push(next, nextCost + hexDistance(grid, next, toCell));
    }
  }
  if (!cameFrom.has(toCell)) return null;
  const path = [];
  for (let cell = toCell; cell !== -1; cell = cameFrom.get(cell)) path.push(cell);
  return path.reverse();
}

// Najbliza dozvoljena celija oko trazene (npr. cilj u zabranjenoj teritoriji, radijus bitke).
function findNearestAllowedCell(grid, cell, isAllowed, maxRadius = 12) {
  if (isAllowed(cell)) return cell;
  const seen = new Set([cell]);
  let frontier = [cell];
  for (let radius = 1; radius <= maxRadius && frontier.length > 0; radius += 1) {
    const next = [];
    for (const current of frontier) {
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = neighborIndex(grid, current, direction);
        if (neighbor < 0 || seen.has(neighbor)) continue;
        seen.add(neighbor);
        if (isAllowed(neighbor)) return neighbor;
        next.push(neighbor);
      }
    }
    frontier = next;
  }
  return -1;
}

export { findHexPath, findNearestAllowedCell, hexDistance };
