import { all, run } from '../../config/database.js';
import { mapEngineerRow } from '../../models/simulationEngineerModel.js';

function mapEmbassy(row) {
  return {
    id: Number(row.id),
    stateId: Number(row.state_id),
    hostStateId: Number(row.host_state_id),
    level: Number(row.level),
    invested: Number(row.invested),
    builtTurn: Number(row.built_turn)
  };
}

async function listEmbassies(simulationId) {
  return (await all('SELECT * FROM simulation_embassies WHERE simulation_id = ? ORDER BY id;', [simulationId])).map(mapEmbassy);
}

async function findEmbassy(simulationId, stateId, hostStateId) {
  const [row] = await all(
    'SELECT * FROM simulation_embassies WHERE simulation_id = ? AND state_id = ? AND host_state_id = ?;',
    [simulationId, stateId, hostStateId]
  );
  return row ? mapEmbassy(row) : null;
}

async function saveEmbassyInvestment(simulationId, { stateId, hostStateId, cost, turn }) {
  await run(
    `INSERT INTO simulation_embassies (simulation_id, state_id, host_state_id, level, invested, built_turn)
     VALUES (?, ?, ?, 1, ?, ?)
     ON CONFLICT (state_id, host_state_id) DO UPDATE SET level = level + 1, invested = invested + excluded.invested;`,
    [simulationId, stateId, hostStateId, cost, turn]
  );
}

async function moveEmbassy(embassyId, stateId, hostStateId) {
  await run('UPDATE simulation_embassies SET state_id = ?, host_state_id = ? WHERE id = ?;', [stateId, hostStateId, embassyId]);
}

async function deleteEmbassy(embassyId) {
  await run('DELETE FROM simulation_embassies WHERE id = ?;', [embassyId]);
}

async function listDiplomats(simulationId) {
  const rows = await all(
    `SELECT d.embassy_id, d.assigned_turn, m.state_id AS embassy_state_id, m.host_state_id, m.level AS embassy_level, e.*
     FROM simulation_embassy_diplomats d
     INNER JOIN simulation_embassies m ON m.id = d.embassy_id
     INNER JOIN simulation_engineers e ON e.id = d.engineer_id
     WHERE d.simulation_id = ? ORDER BY d.engineer_id;`,
    [simulationId]
  );
  return rows.map((row) => ({
    embassyId: Number(row.embassy_id),
    stateId: Number(row.embassy_state_id),
    hostStateId: Number(row.host_state_id),
    embassyLevel: Number(row.embassy_level),
    assignedTurn: Number(row.assigned_turn),
    engineer: mapEngineerRow(row)
  }));
}

async function loadDiplomatEngineerIds(simulationId) {
  const rows = await all('SELECT engineer_id FROM simulation_embassy_diplomats WHERE simulation_id = ?;', [simulationId]);
  return new Set(rows.map((row) => Number(row.engineer_id)));
}

async function insertDiplomat(simulationId, { engineerId, embassyId, turn }) {
  await run(
    'INSERT INTO simulation_embassy_diplomats (engineer_id, simulation_id, embassy_id, assigned_turn) VALUES (?, ?, ?, ?);',
    [engineerId, simulationId, embassyId, turn]
  );
}

async function deleteDiplomat(engineerId) {
  await run('DELETE FROM simulation_embassy_diplomats WHERE engineer_id = ?;', [engineerId]);
}

export {
  deleteDiplomat,
  deleteEmbassy,
  findEmbassy,
  insertDiplomat,
  listDiplomats,
  listEmbassies,
  loadDiplomatEngineerIds,
  moveEmbassy,
  saveEmbassyInvestment
};
