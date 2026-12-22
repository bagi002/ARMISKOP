import { MAP_KM_PER_UNIT, cellCenterX, cellCenterY, createHexGrid } from './mapEngine.js';
import { centerOf, rangeKm } from '../../../shared/military/territorialRegroupPlanner.js';

// Položaj jedinica u km (REQ-SW-1361). Bez mape partije položaj nije poznat, pa ekran radi bez kolona udaljenosti.
function createPositions(map) {
  if (!map) return null;
  const grid = createHexGrid(map.cols, map.rows);
  const pointOf = (cell) => (cell === null || cell === undefined ? null
    : { x: cellCenterX(grid, Number(cell)) * MAP_KM_PER_UNIT, y: cellCenterY(grid, Number(cell)) * MAP_KM_PER_UNIT });
  const toMap = (point) => [point.x / MAP_KM_PER_UNIT, point.y / MAP_KM_PER_UNIT];
  return { pointOf, toMap };
}

function distanceKm(left, right) {
  return left && right ? Math.hypot(left.x - right.x, left.y - right.y) : null;
}

function unitPoints(units, positions) {
  return positions ? units.map((unit) => positions.pointOf(unit.mapCell)).filter(Boolean) : [];
}

// Težište i raspon formacije; jedna jedinica nema raspon.
function resolveSpread(units, positions) {
  const points = unitPoints(units, positions);
  return { center: centerOf(points), range: points.length > 1 ? rangeKm(points) : null };
}

function formatKm(value) {
  return value === null || value === undefined ? '—' : `${Math.round(value).toLocaleString('sr-RS')} km`;
}

export { createPositions, distanceKm, formatKm, resolveSpread };
