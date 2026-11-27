import { cellAtPoint, cellCenterX, cellCenterY, createHexGrid } from '../../../shared/map/index.js';

// Geografske koordinate -> celija gotove mape (REQ-SW-710) bez izvornog bbox-a: projekcija se uci iz gradova
// koji vec postoje na mapi (najmanji kvadrati nad sinusoidnom formom), a lokalna greska se ispravlja
// tezinskim prosjekom odstupanja najblizih poznatih gradova.
const NEAREST_KNOWN = 4;

function solveLeastSquares(rows, values) {
  const size = rows[0].length;
  const matrix = Array.from({ length: size }, () => Array(size).fill(0));
  const vector = Array(size).fill(0);
  rows.forEach((row, index) => {
    for (let a = 0; a < size; a += 1) {
      vector[a] += row[a] * values[index];
      for (let b = 0; b < size; b += 1) matrix[a][b] += row[a] * row[b];
    }
  });
  for (let i = 0; i < size; i += 1) {
    let pivot = i;
    for (let k = i + 1; k < size; k += 1) if (Math.abs(matrix[k][i]) > Math.abs(matrix[pivot][i])) pivot = k;
    [matrix[i], matrix[pivot]] = [matrix[pivot], matrix[i]];
    [vector[i], vector[pivot]] = [vector[pivot], vector[i]];
    for (let k = i + 1; k < size; k += 1) {
      const factor = matrix[k][i] / matrix[i][i];
      for (let c = i; c < size; c += 1) matrix[k][c] -= factor * matrix[i][c];
      vector[k] -= factor * vector[i];
    }
  }
  const result = Array(size).fill(0);
  for (let i = size - 1; i >= 0; i -= 1) {
    let sum = vector[i];
    for (let c = i + 1; c < size; c += 1) sum -= matrix[i][c] * result[c];
    result[i] = sum / matrix[i][i];
  }
  return result;
}

const cosDeg = (degrees) => Math.cos((degrees * Math.PI) / 180);
const xTerms = (lat, lon) => [lon * cosDeg(lat), cosDeg(lat), 1];
const yTerms = (lat) => [lat, 1];
const dot = (terms, weights) => terms.reduce((sum, value, index) => sum + value * weights[index], 0);

// known: [{ lat, lon, cell }] gradovi sa poznatom celijom.
function createLearnedProjection(cols, rows, known) {
  if (known.length < 6) throw new Error('Za ucenje projekcije treba bar 6 poznatih gradova.');
  const grid = createHexGrid(cols, rows);
  const anchors = known.map((city) => ({ ...city, x: cellCenterX(grid, city.cell), y: cellCenterY(grid, city.cell) }));
  const wx = solveLeastSquares(anchors.map((city) => xTerms(city.lat, city.lon)), anchors.map((city) => city.x));
  const wy = solveLeastSquares(anchors.map((city) => yTerms(city.lat)), anchors.map((city) => city.y));
  const raw = (lat, lon) => ({ x: dot(xTerms(lat, lon), wx), y: dot(yTerms(lat), wy) });
  anchors.forEach((city) => {
    const point = raw(city.lat, city.lon);
    city.dx = city.x - point.x;
    city.dy = city.y - point.y;
  });
  const toMap = (lat, lon) => {
    const point = raw(lat, lon);
    const nearest = anchors
      .map((city) => ({ city, distance: Math.hypot(city.lat - lat, (city.lon - lon) * cosDeg(lat)) }))
      .sort((left, right) => left.distance - right.distance)
      .slice(0, NEAREST_KNOWN);
    const weights = nearest.map((entry) => 1 / Math.max(0.05, entry.distance) ** 2);
    const total = weights.reduce((sum, value) => sum + value, 0);
    const dx = nearest.reduce((sum, entry, index) => sum + entry.city.dx * weights[index], 0) / total;
    const dy = nearest.reduce((sum, entry, index) => sum + entry.city.dy * weights[index], 0) / total;
    return { x: point.x + dx, y: point.y + dy };
  };
  const residual = anchors.reduce((sum, city) => {
    const point = raw(city.lat, city.lon);
    return sum + Math.hypot(point.x - city.x, point.y - city.y);
  }, 0) / anchors.length;
  return { grid, toMap, residual };
}

// Celija teritorije najbliza tacki (direktan pogodak ako je slobodan i u teritoriji).
function placeOnTerritory(projection, ownedCells, usedCells, lat, lon) {
  const { grid } = projection;
  const point = projection.toMap(lat, lon);
  const direct = cellAtPoint(grid, point.x, point.y);
  if (ownedCells.has(direct) && !usedCells.has(direct)) return { cell: direct, offset: 0 };
  let best = null;
  let bestDistance = Infinity;
  ownedCells.forEach((cell) => {
    if (usedCells.has(cell)) return;
    const distance = Math.hypot(cellCenterX(grid, cell) - point.x, cellCenterY(grid, cell) - point.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = cell;
    }
  });
  return { cell: best, offset: bestDistance };
}

export { createLearnedProjection, placeOnTerritory };
