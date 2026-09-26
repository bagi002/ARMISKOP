import { neighborIndex } from './hexGrid.js';
import { PriorityQueue } from './priorityQueue.js';

// Broj neprekidnih lukova suseda koji ispunjavaju uslov; jedan luk znaci da
// uklanjanje celije ne prekida povezanost.
function countNeighborArcs(grid, cell, isMember) {
  let arcs = 0;
  let members = 0;

  for (let direction = 0; direction < 6; direction += 1) {
    const current = isMember(neighborIndex(grid, cell, direction));
    const previous = isMember(neighborIndex(grid, cell, (direction + 5) % 6));
    if (current) members += 1;
    if (current && !previous) arcs += 1;
  }

  return { arcs, members };
}

function markOuterSea(grid, land) {
  const outer = new Uint8Array(grid.size);
  const stack = [];

  for (let index = 0; index < grid.size; index += 1) {
    const col = index % grid.cols;
    const row = Math.floor(index / grid.cols);
    const onEdge = col === 0 || row === 0 || col === grid.cols - 1 || row === grid.rows - 1;
    if (onEdge && !land[index]) {
      outer[index] = 1;
      stack.push(index);
    }
  }

  while (stack.length > 0) {
    const cell = stack.pop();
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      if (neighbor < 0 || outer[neighbor] || land[neighbor]) continue;
      outer[neighbor] = 1;
      stack.push(neighbor);
    }
  }

  return outer;
}

function isCoastal(grid, cell, outer) {
  for (let direction = 0; direction < 6; direction += 1) {
    const neighbor = neighborIndex(grid, cell, direction);
    if (neighbor < 0 || outer[neighbor]) return true;
  }
  return false;
}

// Jezera postaju kopno, a isti broj najudaljenijih obalnih celija postaje more,
// tako da kontinent ostane povezan i tacne velicine.
function fillLakesAndTrim(grid, land, cost, targetCount) {
  const outer = markOuterSea(grid, land);
  let landCount = 0;

  for (let index = 0; index < grid.size; index += 1) {
    if (!land[index] && !outer[index]) land[index] = 1;
    if (land[index]) landCount += 1;
  }

  const queue = new PriorityQueue();
  for (let index = 0; index < grid.size; index += 1) {
    if (land[index] && isCoastal(grid, index, outer)) queue.push(index, -cost[index]);
  }

  const isLand = (cell) => cell >= 0 && land[cell] === 1;

  while (landCount > targetCount && queue.size > 0) {
    const cell = queue.pop();
    if (!land[cell]) continue;
    const { arcs, members } = countNeighborArcs(grid, cell, isLand);
    if (arcs !== 1 || members === 0 || members === 6) continue;
    land[cell] = 0;
    outer[cell] = 1;
    landCount -= 1;

    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      if (isLand(neighbor)) queue.push(neighbor, -cost[neighbor]);
    }
  }
}

export { countNeighborArcs, fillLakesAndTrim };
