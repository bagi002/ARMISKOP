import { createContinentDomain } from '../../../shared/map/index.js';

function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function mapSimulationMapRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    seed: row.seed,
    generatorVersion: row.generator_version,
    cellKm2: Number(row.cell_km2),
    cols: Number(row.grid_cols),
    rows: Number(row.grid_rows),
    landCells: parseJson(row.land_cells, []),
    holders: parseJson(row.holders, []),
    officials: parseJson(row.officials, []),
    anchors: parseJson(row.anchors, {}),
    decor: parseJson(row.decor, null),
    version: Number(row.version)
  };
}

function createMapDomain(map) {
  return createContinentDomain({ cols: map.cols, rows: map.rows, landCells: map.landCells });
}

function countCellsByState(holders) {
  const counts = new Map();
  holders.forEach((stateId) => counts.set(stateId, (counts.get(stateId) ?? 0) + 1));
  return counts;
}

function toLocals(domain, cells = []) {
  return cells.map((cell) => domain.localByCell.get(Number(cell))).filter((local) => local !== undefined);
}

function toCells(domain, locals = []) {
  return locals.map((local) => domain.cells[local]);
}

export { countCellsByState, createMapDomain, mapSimulationMapRow, parseJson, toCells, toLocals };
