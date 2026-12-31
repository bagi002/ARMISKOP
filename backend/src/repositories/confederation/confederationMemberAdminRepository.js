import { all } from '../../config/database.js';

async function listConfederationMemberRows(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT m.member_state_id, m.contribution_percent, m.concession_balance, s.name
     FROM simulation_confederation_members m
     INNER JOIN simulation_states s ON s.id = m.member_state_id
     WHERE m.simulation_id = ? AND m.confederation_state_id = ?
     ORDER BY s.name;`,
    [simulationId, confederationStateId]
  );
  return rows.map((row) => ({
    stateId: Number(row.member_state_id),
    name: row.name,
    contributionPercent: Number(row.contribution_percent),
    concessionBalance: Number(row.concession_balance ?? 0)
  }));
}

async function listEligibleAdmitStates(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT s.id, s.name
     FROM simulation_states s
     WHERE s.simulation_id = ?
       AND s.is_confederation = 0
       AND COALESCE(s.is_un_entity, 0) = 0 AND s.absorbed_into_state_id IS NULL
       AND s.id <> ?
       AND NOT EXISTS (
         SELECT 1 FROM simulation_confederation_members m
         WHERE m.simulation_id = s.simulation_id AND m.member_state_id = s.id
       )
     ORDER BY s.name;`,
    [simulationId, confederationStateId]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name }));
}

export { listConfederationMemberRows, listEligibleAdmitStates };
