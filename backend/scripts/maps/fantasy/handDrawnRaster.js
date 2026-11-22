import { cellAtPoint, cellCenterX, cellCenterY, createHexGrid, neighborIndex } from '../../../../shared/map/index.js';

// Rucno nacrtana mapa -> heksagonalne celije (REQ-SW-628). Normalizovane koordinate (0-1) se preslikavaju na
// unutrasnjost mreze (rub ostaje more); obala i granice se blago talasaju, da ne izgledaju kao prave linije.
const MARGIN = 3;

function createCanvas(cols, rows) {
  const grid = createHexGrid(cols, rows);
  const width = Math.sqrt(3) * (cols + 0.5);
  const height = 1.5 * rows + 0.5;
  const left = MARGIN * Math.sqrt(3);
  const top = MARGIN * 1.5;
  const spanX = width - 2 * left;
  const spanY = height - 2 * top;
  const toMap = ([x, y]) => [Math.round((left + x * spanX) * 100) / 100, Math.round((top + y * spanY) * 100) / 100];
  const toNormal = (cell) => [(cellCenterX(grid, cell) - left) / spanX, (cellCenterY(grid, cell) - top) / spanY];
  return { grid, toMap, toNormal };
}

// Talasanje: zbir sinusoida razlicitih frekvencija (deterministicno, bez slucajnosti), kao drhtaj ruke na obali.
const WAVES = [[23.1, 4.7, 0.45], [57.3, -11.2, 0.25], [91.7, 37.9, 0.15], [143.3, -71.9, 0.1], [211.7, 97.1, 0.05]];

function warp([x, y], amplitude) {
  let dx = 0;
  let dy = 0;
  WAVES.forEach(([main, cross, weight], index) => {
    dx += Math.sin(y * main + x * cross + index) * weight;
    dy += Math.sin(x * main * 0.93 - y * cross + index * 2.1) * weight;
  });
  return [x + dx * amplitude, y + dy * amplitude];
}

function inside(polygon, [x, y]) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) result = !result;
  }
  return result;
}

function neighbors(grid, cell) {
  const list = [];
  for (let direction = 0; direction < 6; direction += 1) {
    const next = neighborIndex(grid, cell, direction);
    if (next >= 0) list.push(next);
  }
  return list;
}

function components(grid, cells) {
  const pending = new Set(cells);
  const result = [];
  for (const start of cells) {
    if (!pending.has(start)) continue;
    pending.delete(start);
    const group = [start];
    for (let index = 0; index < group.length; index += 1) {
      neighbors(grid, group[index]).forEach((next) => { if (pending.has(next)) { pending.delete(next); group.push(next); } });
    }
    result.push(group);
  }
  return result.sort((left, right) => right.length - left.length);
}

// Teritorija celije: najblize jezgro (udaljenost / tezina) poslije talasanja.
function nearestTerritory(cores, point) {
  let best = null;
  let bestScore = Infinity;
  for (const [key, list] of Object.entries(cores)) {
    for (const [x, y, weight] of list) {
      const score = Math.hypot(point[0] - x, (point[1] - y) * 0.85) / weight;
      if (score < bestScore) { bestScore = score; best = key; }
    }
  }
  return best;
}

// Kopno = unutar obale i van unutrasnjih mora; zadrzava se najveca kopnena cjelina; svaka teritorija ostaje
// jedan komad (otcijepljeni djelovi prelaze susjedu koji ih najvise okruzuje).
function rasterizeHandDrawn({ cols, rows, coastline, seas, cores }) {
  const canvas = createCanvas(cols, rows);
  const { grid, toNormal } = canvas;
  const owner = new Map();
  for (let cell = 0; cell < grid.size; cell += 1) {
    const point = toNormal(cell);
    const coastPoint = warp(point, 0.026);
    if (!inside(coastline, coastPoint) || seas.some((sea) => inside(sea, coastPoint))) continue;
    owner.set(cell, nearestTerritory(cores, warp(point, 0.04)));
  }
  const [mainland = []] = components(grid, [...owner.keys()]);
  const keep = new Set(mainland);
  [...owner.keys()].forEach((cell) => { if (!keep.has(cell)) owner.delete(cell); });
  for (const key of Object.keys(cores)) {
    components(grid, [...owner.keys()].filter((cell) => owner.get(cell) === key)).slice(1).forEach((piece) => {
      const around = new Map();
      piece.forEach((cell) => neighbors(grid, cell).forEach((next) => {
        const other = owner.get(next);
        if (other && other !== key) around.set(other, (around.get(other) ?? 0) + 1);
      }));
      const [best] = [...around].sort((left, right) => right[1] - left[1]);
      piece.forEach((cell) => (best ? owner.set(cell, best[0]) : owner.delete(cell)));
    });
  }
  const landCells = [...owner.keys()].sort((left, right) => left - right);
  return { canvas, landCells, holders: landCells.map((cell) => owner.get(cell)) };
}

// Grad na najblizu slobodnu celiju svoje teritorije.
function placeCityCell(canvas, ownedCells, used, point) {
  const [x, y] = canvas.toMap(point);
  const direct = cellAtPoint(canvas.grid, x, y);
  if (ownedCells.has(direct) && !used.has(direct)) return direct;
  let best = null;
  let bestDistance = Infinity;
  ownedCells.forEach((cell) => {
    if (used.has(cell)) return;
    const distance = Math.hypot(cellCenterX(canvas.grid, cell) - x, cellCenterY(canvas.grid, cell) - y);
    if (distance < bestDistance) { bestDistance = distance; best = cell; }
  });
  return best;
}

// Rijeka: tacke na kopnu (najduzi neprekinut niz), sa medjutackama na svakih ~1 jedinicu i blagim vijuganjem.
function drawRiver(canvas, land, points) {
  const dense = [];
  points.forEach((point, index) => {
    if (index === 0) { dense.push(point); return; }
    const [px, py] = points[index - 1];
    const steps = Math.max(1, Math.round(Math.hypot(point[0] - px, point[1] - py) * 120));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      dense.push(warp([px + (point[0] - px) * t, py + (point[1] - py) * t], 0.006));
    }
  });
  const runs = [];
  let current = [];
  dense.map(canvas.toMap).forEach((point) => {
    if (land.has(cellAtPoint(canvas.grid, point[0], point[1]))) current.push(point);
    else if (current.length) { runs.push(current); current = []; }
  });
  if (current.length) runs.push(current);
  return runs.sort((left, right) => right.length - left.length)[0] ?? [];
}

export { drawRiver, placeCityCell, rasterizeHandDrawn };
