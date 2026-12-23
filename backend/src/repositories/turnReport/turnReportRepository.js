import { all, run } from '../../config/database.js';

// Zapisi izvještaja poteza (REQ-SW-1382). Čuva se samo posljednji potez: stariji izvještaji se ne otvaraju ponovo.
const parseRow = (row) => ({
  stateId: Number(row.state_id), playerId: Number(row.player_id), turnNumber: Number(row.turn_number),
  isComplete: Number(row.is_complete) === 1, content: JSON.parse(row.content)
});

async function listPlayedStates(simulationId) {
  const rows = await all(
    `SELECT id, name, player_id FROM simulation_states
      WHERE simulation_id = ? AND player_id IS NOT NULL AND is_un_entity = 0 AND absorbed_into_state_id IS NULL ORDER BY id ASC;`,
    [simulationId]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name, playerId: Number(row.player_id) }));
}

async function saveTurnBaseline(simulationId, turnNumber, state, content) {
  await run(
    `INSERT OR REPLACE INTO simulation_turn_reports (simulation_id, turn_number, state_id, player_id, is_complete, content)
     VALUES (?, ?, ?, ?, 0, ?);`,
    [simulationId, turnNumber, state.id, state.playerId, JSON.stringify(content)]
  );
}

async function completeTurnReportRow(simulationId, turnNumber, stateId, content) {
  await run(
    'UPDATE simulation_turn_reports SET is_complete = 1, content = ? WHERE simulation_id = ? AND turn_number = ? AND state_id = ?;',
    [JSON.stringify(content), simulationId, turnNumber, stateId]
  );
}

async function deleteOlderTurnReports(simulationId, turnNumber) {
  await run('DELETE FROM simulation_turn_reports WHERE simulation_id = ? AND turn_number < ?;', [simulationId, turnNumber]);
}

async function listTurnReportRows(simulationId, turnNumber) {
  const rows = await all(
    'SELECT * FROM simulation_turn_reports WHERE simulation_id = ? AND turn_number = ? ORDER BY state_id ASC;',
    [simulationId, turnNumber]
  );
  return rows.map(parseRow);
}

async function listPlayerTurnReports(simulationId, playerId) {
  const rows = await all(
    `SELECT * FROM simulation_turn_reports WHERE simulation_id = ? AND player_id = ? AND is_complete = 1
        AND turn_number = (SELECT MAX(turn_number) FROM simulation_turn_reports WHERE simulation_id = ? AND player_id = ? AND is_complete = 1)
      ORDER BY state_id ASC;`,
    [simulationId, playerId, simulationId, playerId]
  );
  return rows.map(parseRow);
}

// Knjiga od poteza koji se zatvara nadalje: rate nabavke se knjiže već u novi potez.
async function readLedgerSince(stateId, turnNumber) {
  const read = async (table) => Object.fromEntries((await all(
    `SELECT category, SUM(amount) AS amount FROM ${table} WHERE state_id = ? AND turn_number >= ? GROUP BY category;`,
    [stateId, turnNumber]
  )).map((row) => [row.category, Number(row.amount) || 0]));
  return { income: await read('simulation_state_turn_incomes'), expense: await read('simulation_state_turn_expenses') };
}

export {
  completeTurnReportRow, deleteOlderTurnReports, listPlayedStates, listPlayerTurnReports, listTurnReportRows, readLedgerSince, saveTurnBaseline
};
