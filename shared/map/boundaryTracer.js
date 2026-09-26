import { CORNER_OFFSETS, EDGE_CORNERS, cellCenterX, cellCenterY, neighborIndex, vertexKey } from './hexGrid.js';
import { smoothLoop } from './boundarySmoothing.js';

// Ivice izmedju celija razlicitih vlasnika, usmerene isto oko svakog vlasnika.
// Na heksagonalnom temenu se srecu tri celije, pa svaki vlasnik ima tacno
// jednu izlaznu ivicu po temenu i petlje su jednoznacne.
function collectOutgoingEdges(grid, cells, keyOfCell) {
  const outgoingByOwner = new Map();

  for (const cell of cells) {
    const owner = keyOfCell(cell);
    if (owner < 0) continue;
    const centerX = cellCenterX(grid, cell);
    const centerY = cellCenterY(grid, cell);
    let outgoing = outgoingByOwner.get(owner);
    if (!outgoing) {
      outgoing = new Map();
      outgoingByOwner.set(owner, outgoing);
    }

    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = neighborIndex(grid, cell, direction);
      const other = neighbor < 0 ? -1 : keyOfCell(neighbor);
      if (other === owner) continue;
      const [fromCorner, toCorner] = EDGE_CORNERS[direction];
      const fromX = centerX + CORNER_OFFSETS[fromCorner][0];
      const fromY = centerY + CORNER_OFFSETS[fromCorner][1];
      const toX = centerX + CORNER_OFFSETS[toCorner][0];
      const toY = centerY + CORNER_OFFSETS[toCorner][1];
      const from = vertexKey(fromX, fromY);
      outgoing.set(from, { from, to: vertexKey(toX, toY), x: fromX, y: fromY, other });
    }
  }

  return outgoingByOwner;
}

function traceBoundaryLoops(grid, cells, keyOfCell) {
  const loopsByOwner = new Map();

  for (const [owner, outgoing] of collectOutgoingEdges(grid, cells, keyOfCell)) {
    const visited = new Set();
    const loops = [];

    for (const start of outgoing.values()) {
      if (visited.has(start.from)) continue;
      const points = [];
      const others = [];
      let edge = start;

      while (edge && !visited.has(edge.from)) {
        visited.add(edge.from);
        points.push([edge.x, edge.y]);
        others.push(edge.other);
        edge = outgoing.get(edge.to);
      }

      if (points.length > 2) loops.push({ points, others });
    }

    loopsByOwner.set(owner, loops);
  }

  return loopsByOwner;
}

function formatLoop(points) {
  return `M${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L')}Z`;
}

// SVG putanja po vlasniku; zajednicke deonice se glacaju identicno sa obe strane.
function buildOwnerPaths(grid, cells, keyOfCell, smoothing = 2) {
  const paths = new Map();

  for (const [owner, loops] of traceBoundaryLoops(grid, cells, keyOfCell)) {
    paths.set(owner, loops.map((loop) => formatLoop(smoothLoop(loop.points, loop.others, smoothing))).join(''));
  }

  return paths;
}

export { buildOwnerPaths, traceBoundaryLoops };
