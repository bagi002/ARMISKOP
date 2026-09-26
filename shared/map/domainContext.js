import { cellCenterX, cellCenterY, neighborIndex } from './hexGrid.js';

// Lokalni pogled na podskup celija (ceo kontinent ili teritorija jedne drzave):
// pozicije, susedi unutar domena (-1 van domena) i granice.
function createDomainContext(grid, cells) {
  const count = cells.length;
  const localByCell = new Map();
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const neighbors = new Int32Array(count * 6).fill(-1);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  cells.forEach((cell, local) => localByCell.set(cell, local));

  for (let local = 0; local < count; local += 1) {
    const cell = cells[local];
    x[local] = cellCenterX(grid, cell);
    y[local] = cellCenterY(grid, cell);
    minX = Math.min(minX, x[local]);
    minY = Math.min(minY, y[local]);
    maxX = Math.max(maxX, x[local]);
    maxY = Math.max(maxY, y[local]);

    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      const neighborLocal = neighbor < 0 ? undefined : localByCell.get(neighbor);
      if (neighborLocal !== undefined) neighbors[local * 6 + direction] = neighborLocal;
    }
  }

  return {
    grid,
    cells,
    count,
    localByCell,
    x,
    y,
    neighbors,
    bounds: { minX, minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) }
  };
}

function toNormalizedPoint(domain, x, y) {
  return {
    x: (x - domain.bounds.minX) / domain.bounds.width,
    y: (y - domain.bounds.minY) / domain.bounds.height
  };
}

function fromNormalizedPoint(domain, point) {
  return {
    x: domain.bounds.minX + Number(point.x) * domain.bounds.width,
    y: domain.bounds.minY + Number(point.y) * domain.bounds.height
  };
}

function findNearestLocal(domain, x, y, accept = () => true) {
  let best = -1;
  let bestDistance = Infinity;

  for (let local = 0; local < domain.count; local += 1) {
    if (!accept(local)) continue;
    const dx = domain.x[local] - x;
    const dy = domain.y[local] - y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = local;
    }
  }

  return best;
}

// Neprekidni lukovi suseda iste vrednosti; jedan luk znaci da je celija
// "prosta" i da je njeno premestanje ne razbija drzavu.
function isSimpleForOwner(domain, owners, local) {
  const owner = owners[local];
  let arcs = 0;
  let members = 0;

  for (let direction = 0; direction < 6; direction += 1) {
    const current = domain.neighbors[local * 6 + direction];
    const previous = domain.neighbors[local * 6 + ((direction + 5) % 6)];
    const currentMember = current >= 0 && owners[current] === owner;
    const previousMember = previous >= 0 && owners[previous] === owner;
    if (currentMember) members += 1;
    if (currentMember && !previousMember) arcs += 1;
  }

  return members > 0 && members < 6 && arcs === 1;
}

export { createDomainContext, findNearestLocal, fromNormalizedPoint, isSimpleForOwner, toNormalizedPoint };
