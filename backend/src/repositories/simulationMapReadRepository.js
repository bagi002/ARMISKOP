import { all } from '../config/database.js';
import { parseJson } from '../models/simulationMapModel.js';

async function listMapStateRows(simulationId) {
  return all(
    `
      SELECT s.id, s.name, s.color, s.territories, s.is_confederation, s.is_un_entity,
        s.nationality_id, m.confederation_state_id
      FROM simulation_states s
      LEFT JOIN simulation_confederation_members m ON m.member_state_id = s.id
      WHERE s.simulation_id = ? AND s.absorbed_into_state_id IS NULL
      ORDER BY s.id ASC;
    `,
    [simulationId]
  );
}

// Vecinska nacionalnost po gradu (REQ-SW-691): najveci population u sastavu.
async function listCityMajorityNationalities(simulationId) {
  return all(
    `
      SELECT n.city_id, n.nationality_id
      FROM simulation_city_population_nationalities n
      INNER JOIN simulation_cities c ON c.id = n.city_id
      WHERE c.simulation_id = ?
        AND n.population = (
          SELECT MAX(n2.population) FROM simulation_city_population_nationalities n2
          WHERE n2.city_id = n.city_id
        )
      GROUP BY n.city_id;
    `,
    [simulationId]
  );
}

async function listActiveMapBattleRows(simulationId) {
  return all(
    `
      SELECT id, war_id, name, attacker_state_id, defender_state_id, attacker_territorial_state_name,
        defender_territorial_state_name, target_territory, backline_territory, front_position,
        map_anchor_x, map_anchor_y, map_width_factor, map_target_cells, map_backline_cells, origin, map_center_cell
      FROM simulation_battles
      WHERE simulation_id = ? AND status = 'active'
      ORDER BY id ASC;
    `,
    [simulationId]
  );
}

async function listCompletedActiveWarTransfers(simulationId) {
  return all(
    `
      SELECT b.id, b.attacker_state_id, b.defender_state_id, b.territory_transfer
      FROM simulation_battles b
      INNER JOIN simulation_wars w ON w.id = b.war_id
      WHERE b.simulation_id = ? AND w.status = 'active' AND b.status = 'completed' AND b.territory_transfer != 0
      ORDER BY b.id ASC;
    `,
    [simulationId]
  );
}

function mapBattleRow(row) {
  return {
    id: Number(row.id),
    warId: Number(row.war_id),
    name: row.name,
    attackerStateId: row.attacker_state_id === null ? null : Number(row.attacker_state_id),
    defenderStateId: row.defender_state_id === null ? null : Number(row.defender_state_id),
    attackerName: row.attacker_territorial_state_name,
    defenderName: row.defender_territorial_state_name,
    targetTerritory: Number(row.target_territory),
    backlineTerritory: Number(row.backline_territory),
    frontPosition: Number(row.front_position),
    anchor: row.map_anchor_x === null ? null : { x: Number(row.map_anchor_x), y: Number(row.map_anchor_y) },
    widthFactor: row.map_width_factor === null ? null : Number(row.map_width_factor),
    targetCells: parseJson(row.map_target_cells, []),
    backlineCells: parseJson(row.map_backline_cells, []),
    isContact: row.origin === 'contact',
    centerCell: row.map_center_cell === null || row.map_center_cell === undefined ? null : Number(row.map_center_cell)
  };
}

export {
  listActiveMapBattleRows,
  listCityMajorityNationalities,
  listCompletedActiveWarTransfers,
  listMapStateRows,
  mapBattleRow
};
