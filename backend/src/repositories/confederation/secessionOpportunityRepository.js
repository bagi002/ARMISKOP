import { all } from '../../config/database.js';

// Ulaz za pogodan trenutak (REQ-SW-787): krize drugih clanica, ratovi KF i posljednji prisilni povratak republike.

async function listOtherSecessions(simulationId, confederationId, republicId) {
  const rows = await all(
    `SELECT s.name, c.republic_state_id, c.declared_turn, w.id AS active_war_id
       FROM simulation_independence_crises c
       JOIN simulation_states s ON s.id = c.republic_state_id
       LEFT JOIN simulation_wars w ON w.id = c.war_id AND w.status = 'active'
      WHERE c.simulation_id = ? AND c.confederation_state_id = ? AND c.republic_state_id <> ?
        AND COALESCE(c.war_outcome, '') <> 'reintegration'
      ORDER BY c.declared_turn DESC, c.id DESC;`,
    [simulationId, confederationId, republicId]
  );
  return rows.map((row) => ({ name: row.name, stateId: Number(row.republic_state_id), declaredTurn: Number(row.declared_turn), atWar: row.active_war_id !== null }));
}

// Rat u kojem je i sama republika nije tudja zauzetost KF, pa se ne racuna.
async function listConfederationWars(simulationId, confederationId, republicId) {
  const rows = await all(
    `SELECT w.name, p.joined_turn_number
       FROM simulation_wars w
       JOIN simulation_war_participants p ON p.war_id = w.id AND p.state_id = ? AND p.status = 'active'
      WHERE w.simulation_id = ? AND w.status = 'active'
        AND NOT EXISTS (SELECT 1 FROM simulation_war_participants own
          WHERE own.war_id = w.id AND own.state_id = ? AND own.status = 'active')
      ORDER BY p.joined_turn_number DESC, w.id DESC;`,
    [confederationId, simulationId, republicId]
  );
  return rows.map((row) => ({ name: row.name, sinceTurn: Number(row.joined_turn_number) }));
}

async function findLastReintegrationTurn(simulationId, confederationId, republicId) {
  const [row] = await all(
    `SELECT MAX(w.end_turn_number) AS turn
       FROM simulation_independence_crises c JOIN simulation_wars w ON w.id = c.war_id
      WHERE c.simulation_id = ? AND c.confederation_state_id = ? AND c.republic_state_id = ?
        AND c.war_outcome = 'reintegration';`,
    [simulationId, confederationId, republicId]
  );
  return row?.turn == null ? null : Number(row.turn);
}

export { findLastReintegrationTurn, listConfederationWars, listOtherSecessions };
