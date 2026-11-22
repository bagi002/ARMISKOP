import { all, run } from '../config/database.js';
import { mapSimulationMapRow } from '../models/simulationMapModel.js';

async function findSimulationMap(simulationId) {
  const [row] = await all('SELECT * FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  return mapSimulationMapRow(row);
}

// Laksi ucitavanje za ekonomiju grada: bez decor JSON-a (REQ-SW-214 / city record posle ulaganja).
async function findSimulationMapForEconomy(simulationId) {
  const [row] = await all(
    `SELECT id, simulation_id, seed, generator_version, cell_km2, grid_cols, grid_rows,
            land_cells, holders, officials, anchors, version
       FROM simulation_maps WHERE simulation_id = ?;`,
    [simulationId]
  );
  return mapSimulationMapRow(row ? { ...row, decor: null } : null);
}

async function hasSimulationMap(simulationId) {
  const [row] = await all('SELECT 1 AS present FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  return Boolean(row);
}

async function insertSimulationMap(map) {
  await run(
    `
      INSERT INTO simulation_maps (
        simulation_id, seed, generator_version, cell_km2, grid_cols, grid_rows,
        land_cells, holders, officials, anchors, decor
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      map.simulationId,
      String(map.seed),
      map.generatorVersion,
      map.cellKm2,
      map.cols,
      map.rows,
      JSON.stringify(map.landCells),
      JSON.stringify(map.holders),
      JSON.stringify(map.officials),
      JSON.stringify(map.anchors ?? {}),
      map.decor ? JSON.stringify(map.decor) : null
    ]
  );
}

async function saveMapOwnership(map) {
  await run(
    `
      UPDATE simulation_maps
      SET holders = ?, officials = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?;
    `,
    [JSON.stringify(map.holders), JSON.stringify(map.officials), map.id]
  );
}

async function saveMapAnchors(mapId, anchors) {
  await run('UPDATE simulation_maps SET anchors = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?;', [JSON.stringify(anchors), mapId]);
}

async function updateStateColor(stateId, color) {
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', [color, stateId]);
}

async function updateBattleMapPlacement(battleId, placement) {
  await run(
    `
      UPDATE simulation_battles
      SET map_anchor_x = ?, map_anchor_y = ?, map_width_factor = ?, map_target_cells = ?, map_backline_cells = ?
      WHERE id = ?;
    `,
    [
      placement.anchorX,
      placement.anchorY,
      placement.widthFactor,
      JSON.stringify(placement.targetCells),
      JSON.stringify(placement.backlineCells),
      battleId
    ]
  );
}

export {
  findSimulationMap,
  findSimulationMapForEconomy,
  hasSimulationMap,
  insertSimulationMap,
  saveMapAnchors,
  saveMapOwnership,
  updateBattleMapPlacement,
  updateStateColor
};
