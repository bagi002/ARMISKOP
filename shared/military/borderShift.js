import { MAP_KM_PER_UNIT } from '../map/constants.js';
import { cellAtPoint, cellCenterX, cellCenterY, gridBounds, neighborIndex } from '../map/hexGrid.js';

// Pomjeranje granice dva susjedna prostora (REQ-SW-1434). Granica se savija za mišem, najviše na mjestu gdje je uhvaćena, a
// prema krajevima sve manje. Mijenjaju se samo ćelije ta dva prostora, pa ono što jedan dobije drugi gubi.
const MIN_REACH = 70 / MAP_KM_PER_UNIT;
// Domet mora biti veći od 1,54 puta pomak, inače bi se savijena granica preklopila sama preko sebe.
const REACH_PER_SHIFT = 1.8;
const CRUMB_CELLS = 3;
const LIMIT_STEPS = 6;
const DIRECTIONS = Object.freeze([0, 1, 2, 3, 4, 5]);

const clamp = (value, limit) => Math.min(limit - 1, Math.max(1, value));
const pointOf = (grid, cell) => ({ x: cellCenterX(grid, cell), y: cellCenterY(grid, cell) });
const neighborsOf = (grid, cell) => DIRECTIONS.map((direction) => neighborIndex(grid, cell, direction)).filter((next) => next >= 0);

// Strana kojoj pripada svaka ćelija mreže: svoja, a za more i tuđu zemlju najbliža od dvije. Bez toga bi uz obalu ostajale trake.
function labelSides(grid, sideByCell) {
  const sides = new Int8Array(grid.size).fill(-1);
  const queue = [...sideByCell.keys()];
  sideByCell.forEach((side, cell) => { sides[cell] = side; });
  for (let at = 0; at < queue.length; at += 1) {
    neighborsOf(grid, queue[at]).forEach((next) => {
      if (sides[next] !== -1) return;
      sides[next] = sides[queue[at]];
      queue.push(next);
    });
  }
  return sides;
}

function listPieces(grid, sideByCell, side) {
  const seen = new Set();
  const pieces = [];
  sideByCell.forEach((value, start) => {
    if (value !== side || seen.has(start)) return;
    const piece = [start];
    seen.add(start);
    for (let at = 0; at < piece.length; at += 1) {
      neighborsOf(grid, piece[at]).forEach((next) => {
        if (sideByCell.get(next) !== side || seen.has(next)) return;
        seen.add(next);
        piece.push(next);
      });
    }
    pieces.push(piece);
  });
  return pieces;
}

// Komad koji pomak odsiječe od ostatka prelazi susjedu, a ostrvo koje je i ranije bilo odvojeno ostaje svome.
function mergeCutPieces(grid, sideByCell, originByCell) {
  [0, 1].forEach((side) => {
    const largest = new Map();
    const pieces = listPieces(grid, sideByCell, side).map((cells) => {
      const origin = cells.map((cell) => originByCell[side].get(cell)).find((value) => value !== undefined) ?? null;
      if (origin !== null && cells.length > (largest.get(origin)?.length ?? 0)) largest.set(origin, cells);
      return { cells, origin };
    });
    pieces.forEach(({ cells, origin }) => {
      const isKept = origin === null ? cells.length >= CRUMB_CELLS : largest.get(origin) === cells;
      if (isKept || !cells.some((cell) => neighborsOf(grid, cell).some((next) => sideByCell.get(next) === 1 - side))) return;
      cells.forEach((cell) => sideByCell.set(cell, 1 - side));
    });
  });
  return sideByCell;
}

// ownerByCell: ćelija -> formacija, pair: dvije formacije čija se granica pomjera, from: { x, y } gdje je uhvaćena,
// minCells: formacija -> najmanji broj ćelija koji joj mora ostati. Vraća (to) => { ownerByCell, limitedId }; limitedId je
// formacija zbog koje granica nije mogla do kraja.
function createBorderDrag({ grid, ownerByCell, pair, from, minCells = new Map() }) {
  const before = new Map();
  ownerByCell.forEach((owner, cell) => { if (pair.includes(owner)) before.set(cell, pair.indexOf(owner)); });
  const sides = labelSides(grid, before);
  const originByCell = [0, 1].map((side) => new Map(listPieces(grid, before, side).flatMap((cells, index) => cells.map((cell) => [cell, index]))));
  const { width, height } = gridBounds(grid);
  const smallest = pair.map((id) => Math.max(1, minCells.get(id) ?? 1));

  const bend = (to, share) => {
    const shift = { x: (to.x - from.x) * share, y: (to.y - from.y) * share };
    const center = { x: from.x + shift.x, y: from.y + shift.y };
    const reach = Math.max(MIN_REACH, Math.hypot(shift.x, shift.y) * REACH_PER_SHIFT);
    const next = new Map(before);
    before.forEach((_side, cell) => {
      const { x, y } = pointOf(grid, cell);
      const ratio = Math.hypot(x - center.x, y - center.y) / reach;
      if (ratio >= 1) return;
      const pull = (1 - ratio * ratio) ** 2;
      // Miš odvučen preko ivice karte vuče granicu do ivice, umjesto da je pusti.
      const source = cellAtPoint(grid, clamp(x - shift.x * pull, width), clamp(y - shift.y * pull, height));
      if (source >= 0) next.set(cell, sides[source]);
    });
    return mergeCutPieces(grid, next, originByCell);
  };
  const findLimited = (sideByCell) => {
    const counts = [0, 0];
    sideByCell.forEach((side) => { counts[side] += 1; });
    return [0, 1].find((side) => counts[side] < smallest[side]) ?? null;
  };
  const toOwners = (sideByCell) => {
    const owners = new Map(ownerByCell);
    sideByCell.forEach((side, cell) => owners.set(cell, pair[side]));
    return owners;
  };

  return (to) => {
    const full = bend(to, 1);
    const limited = findLimited(full);
    if (limited === null) return { ownerByCell: toOwners(full), limitedId: null };
    let best = before;
    for (let step = 0, low = 0, high = 1; step < LIMIT_STEPS; step += 1) {
      const middle = (low + high) / 2;
      const sideByCell = bend(to, middle);
      if (findLimited(sideByCell) === null) {
        best = sideByCell;
        low = middle;
      } else high = middle;
    }
    return { ownerByCell: toOwners(best), limitedId: pair[limited] };
  };
}

// Ivice na kojima se dodiruju dva različita prostora, sa krajevima u koordinatama mape.
function listBorderEdges(grid, ownerByCell) {
  const edges = [];
  ownerByCell.forEach((owner, cell) => neighborsOf(grid, cell).forEach((next) => {
    const other = ownerByCell.get(next);
    if (next < cell || other === undefined || other === owner) return;
    const [here, there] = [pointOf(grid, cell), pointOf(grid, next)];
    const length = Math.hypot(there.x - here.x, there.y - here.y);
    const middle = { x: (here.x + there.x) / 2, y: (here.y + there.y) / 2 };
    const half = { x: (there.y - here.y) / length / 2, y: (here.x - there.x) / length / 2 };
    edges.push({ pair: [owner, other], start: { x: middle.x - half.x, y: middle.y - half.y }, end: { x: middle.x + half.x, y: middle.y + half.y }, normal: { x: (there.x - here.x) / length, y: (there.y - here.y) / length } });
  }));
  return edges;
}

// Ivica najbliža tački, ako je bliža od reach; point je najbliža tačka na njoj.
function findBorderAt(edges, { x, y }, reach) {
  let best = null;
  edges.forEach((edge) => {
    const { start, end } = edge;
    const [dx, dy] = [end.x - start.x, end.y - start.y];
    const along = Math.min(1, Math.max(0, ((x - start.x) * dx + (y - start.y) * dy) / (dx * dx + dy * dy)));
    const point = { x: start.x + dx * along, y: start.y + dy * along };
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance <= reach && (!best || distance < best.distance)) best = { ...edge, point, distance };
  });
  return best;
}

export { createBorderDrag, findBorderAt, listBorderEdges };
