import { all } from '../config/database.js';

async function listConfederationsWithMembers(simulationId) {
  const rows = await all(
    `SELECT confederation.id, confederation.name, confederation.color, scm.member_state_id
     FROM simulation_confederation_members scm
     INNER JOIN simulation_states AS confederation ON confederation.id = scm.confederation_state_id
     WHERE scm.simulation_id = ?;`,
    [simulationId]
  );
  const byId = new Map();
  rows.forEach((row) => {
    const id = Number(row.id);
    if (!byId.has(id)) byId.set(id, { id, name: row.name, color: row.color ?? null, isConfederation: true, memberIds: [] });
    byId.get(id).memberIds.push(Number(row.member_state_id));
  });
  return [...byId.values()];
}

// Konfederacija nema svoje gradove, pa se u filter po drzavi dodaje kada je u listi bar jedna njena clanica (REQ-SW-479).
async function withConfederationFilterStates(simulationId, states) {
  const listed = new Set(states.map((state) => Number(state.id)));
  const confederations = (await listConfederationsWithMembers(simulationId))
    .filter((confederation) => !listed.has(confederation.id) && confederation.memberIds.some((id) => listed.has(id)));
  return [...states, ...confederations].sort((left, right) => String(left.name).localeCompare(String(right.name), 'sr'));
}

export { listConfederationsWithMembers, withConfederationFilterStates };
