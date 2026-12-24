import { all } from '../config/database.js';

// Sadašnje stanje predmeta iz vijesti (REQ-SW-1455): ko je i dalje u ratu, teče li pregovor i postoji li država.
const marks = (ids) => ids.map(() => '?').join(', ');

async function listWarSubjects(simulationId, warIds) {
  if (!warIds.length) return {};
  const wars = await all(
    `SELECT w.id, w.status, EXISTS (SELECT 1 FROM simulation_peace_negotiations n WHERE n.war_id = w.id AND n.status = 'open') AS is_negotiated
       FROM simulation_wars w WHERE w.simulation_id = ? AND w.id IN (${marks(warIds)});`,
    [simulationId, ...warIds]
  );
  const participants = await all(
    `SELECT war_id, state_id, status FROM simulation_war_participants
      WHERE simulation_id = ? AND state_id IS NOT NULL AND war_id IN (${marks(warIds)}) ORDER BY id;`,
    [simulationId, ...warIds]
  );
  return Object.fromEntries(wars.map((war) => {
    const own = participants.filter((row) => Number(row.war_id) === Number(war.id));
    return [Number(war.id), {
      isActive: war.status === 'active',
      isNegotiated: Boolean(war.is_negotiated),
      stateIds: [...new Set(own.map((row) => Number(row.state_id)))],
      activeStateIds: [...new Set(own.filter((row) => row.status === 'active').map((row) => Number(row.state_id)))]
    }];
  }));
}

async function listExistingStateIds(simulationId, stateIds) {
  if (!stateIds.length) return [];
  const rows = await all(
    `SELECT id FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL AND id IN (${marks(stateIds)}) ORDER BY id;`,
    [simulationId, ...stateIds]
  );
  return rows.map((row) => Number(row.id));
}

export { listExistingStateIds, listWarSubjects };
