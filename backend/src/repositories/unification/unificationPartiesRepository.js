import { all } from '../../config/database.js';
import { relationKey, resolveUnificationBlocker } from '../../../../shared/diplomacy/index.js';
import { listRelationRows } from '../diplomacy/relationRepository.js';

// Sve sto uslovi ujedinjenja traze (REQ-SW-643), za sve drzave partije odjednom.
async function loadUnificationWorld(simulationId) {
  const rows = await all(
    `SELECT s.id, s.name, s.territories, s.is_confederation, s.is_un_entity, s.nationality_id, s.player_id,
       (SELECT m.confederation_state_id FROM simulation_confederation_members m WHERE m.member_state_id = s.id) AS confederation_id
     FROM simulation_states s WHERE s.simulation_id = ? AND s.absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  const fighting = await all(
    `SELECT p.war_id, p.side, p.state_id FROM simulation_war_participants p INNER JOIN simulation_wars w ON w.id = p.war_id
     WHERE w.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IS NOT NULL;`,
    [simulationId]
  );
  const inWar = new Set(fighting.map((row) => Number(row.state_id)));
  const opponents = new Set();
  fighting.forEach((left) => fighting.forEach((right) => {
    if (left.war_id === right.war_id && left.side !== right.side) opponents.add(relationKey(left.state_id, right.state_id));
  }));
  const states = new Map(rows.map((row) => [Number(row.id), {
    id: Number(row.id),
    name: row.name,
    territoryKm2: Number(row.territories),
    isConfederation: Number(row.is_confederation) === 1,
    isUnEntity: Number(row.is_un_entity) === 1,
    nationalityId: row.nationality_id ? Number(row.nationality_id) : null,
    playerId: row.player_id ? Number(row.player_id) : null,
    confederationId: row.confederation_id ? Number(row.confederation_id) : null,
    inWar: inWar.has(Number(row.id))
  }]));
  const relations = new Map((await listRelationRows(simulationId)).map((row) => [relationKey(row.stateAId, row.stateBId), row.value]));
  const blockerOf = (hostId, absorbedId) => resolveUnificationBlocker({
    host: states.get(hostId),
    absorbed: states.get(absorbedId),
    relation: relations.get(relationKey(hostId, absorbedId)) ?? 0,
    atWar: opponents.has(relationKey(hostId, absorbedId))
  });
  return { states, blockerOf };
}

export { loadUnificationWorld };
