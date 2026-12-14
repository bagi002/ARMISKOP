import { cellCenterX, cellCenterY, createHexGrid } from '../../../shared/map/index.js';

// Lokacija grupa za stranicu vojske (REQ-SW-352): najblizi grad celiji jedinice; holding po tezistu
// svojih jedinica. Grupe bez polozaja (Rezerva) nemaju lokaciju.
function nearestCity(grid, cities, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const city of cities) {
    const distance = Math.hypot(cellCenterX(grid, city.map_cell) - x, cellCenterY(grid, city.map_cell) - y);
    if (distance < bestDistance) {
      best = city;
      bestDistance = distance;
    }
  }
  return best;
}

function nearestCityOfCell(grid, cities, cell) {
  return nearestCity(grid, cities, cellCenterX(grid, cell), cellCenterY(grid, cell));
}

function attachGroupLocations(groups, groupRows, map, cities) {
  const cellById = new Map(groupRows.map((row) => [Number(row.id), row.map_cell === null || row.map_cell === undefined ? null : Number(row.map_cell)]));
  if (!map || cities.length === 0) {
    groups.forEach((group) => Object.assign(group, { mapCell: cellById.get(Number(group.id)) ?? null, locationName: null }));
    return;
  }
  const grid = createHexGrid(map.cols, map.rows);
  const byId = new Map(groups.map((group) => [Number(group.id), group]));
  const unitCells = (group) => (group.type === 'unit'
    ? [cellById.get(Number(group.id))]
    : group.childGroupIds.flatMap((childId) => (byId.has(childId) ? unitCells(byId.get(childId)) : []))).filter((cell) => cell !== null && cell !== undefined);
  for (const group of groups) {
    const cells = unitCells(group);
    group.mapCell = group.type === 'unit' ? cellById.get(Number(group.id)) ?? null : null;
    if (!cells.length) {
      group.locationName = null;
      continue;
    }
    const x = cells.reduce((sum, cell) => sum + cellCenterX(grid, cell), 0) / cells.length;
    const y = cells.reduce((sum, cell) => sum + cellCenterY(grid, cell), 0) / cells.length;
    group.locationName = nearestCity(grid, cities, x, y)?.name ?? null;
  }
}

export { attachGroupLocations, nearestCityOfCell };
