import { all } from '../config/database.js';

// Pomocni podaci za snimak sveta hronike (REQ-SW-239, REQ-SW-240).
async function listChronicleStateRows(simulationId) {
  return all(
    'SELECT id, name, is_confederation, is_un_entity, absorbed_into_state_id FROM simulation_states WHERE simulation_id = ?;',
    [simulationId]
  );
}

async function listTurnIncomes(simulationId, turnNumber) {
  const rows = await all(
    'SELECT state_id, income FROM simulation_state_turn_stats WHERE simulation_id = ? AND turn_number = ?;',
    [simulationId, turnNumber]
  );
  return new Map(rows.map((row) => [Number(row.state_id), row.income === null ? null : Number(row.income)]));
}

async function countActiveWars(simulationId) {
  const [row] = await all("SELECT COUNT(*) AS total FROM simulation_wars WHERE simulation_id = ? AND status = 'active';", [simulationId]);
  return Number(row?.total ?? 0);
}

async function findUnTreasury(simulationId) {
  const [row] = await all('SELECT treasury_budget FROM simulation_un_organizations WHERE simulation_id = ?;', [simulationId]);
  return row ? Number(row.treasury_budget) : null;
}

export { countActiveWars, findUnTreasury, listChronicleStateRows, listTurnIncomes };
