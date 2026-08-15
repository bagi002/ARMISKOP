import { all } from '../config/database.js';

async function listConfederationMemberRows(simulationId) {
  return all(
    `
      SELECT
        cm.confederation_state_id,
        cm.member_state_id,
        member_state.name AS member_name,
        member_state.territories AS member_territories
      FROM simulation_confederation_members cm
      INNER JOIN simulation_states member_state ON member_state.id = cm.member_state_id
      WHERE cm.simulation_id = ?
      ORDER BY member_state.name COLLATE NOCASE ASC;
    `,
    [simulationId]
  );
}

async function resolveConfederationMembersById(simulationId) {
  const rows = await listConfederationMemberRows(simulationId);
  const membersByConfederationId = new Map();

  for (const row of rows) {
    const confederationId = Number(row.confederation_state_id);

    if (!membersByConfederationId.has(confederationId)) {
      membersByConfederationId.set(confederationId, []);
    }

    membersByConfederationId.get(confederationId).push({
      stateId: Number(row.member_state_id),
      name: row.member_name,
      territories: Number(row.member_territories)
    });
  }

  return membersByConfederationId;
}

export { resolveConfederationMembersById };
