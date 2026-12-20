import { all } from '../../config/database.js';
import { admitUnMember } from '../../repositories/simulationUnMembershipDecisionRepository.js';

// Strane spajanja KF sa nasljednicom (REQ-SW-667, REQ-SW-947): stanje drzava i prenos mjesta u UN.
async function loadMergeParty(simulationId, stateId) {
  const [row] = await all(
    `SELECT id, name, territories, player_id, is_confederation,
            COALESCE(absorbed_into_state_id, 0) AS absorbed_into_state_id
       FROM simulation_states
      WHERE simulation_id = ? AND id = ?;`,
    [simulationId, stateId]
  );
  if (!row || Number(row.absorbed_into_state_id) > 0) return null;
  return {
    id: Number(row.id),
    name: row.name,
    territoryKm2: Number(row.territories ?? 0),
    playerId: row.player_id == null ? null : Number(row.player_id),
    isConfederation: Number(row.is_confederation) === 1
  };
}

async function playerLeadsAnotherState(simulationId, confederation) {
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id = ? AND id <> ? AND absorbed_into_state_id IS NULL LIMIT 1;',
    [simulationId, confederation.playerId, confederation.id]
  );
  return rows.length > 0;
}

async function transferUnSeat(simulationId, fromStateId, toStateId) {
  const [seat] = await all(
    'SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ? AND state_id = ?;',
    [simulationId, fromStateId]
  );
  if (!seat) return false;
  const [already] = await all(
    'SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ? AND state_id = ?;',
    [simulationId, toStateId]
  );
  if (already) return false;
  const [timeline] = await all(
    'SELECT current_year, current_month FROM simulations WHERE id = ?;',
    [simulationId]
  );
  await admitUnMember(simulationId, toStateId, timeline ?? {});
  return true;
}

export { loadMergeParty, playerLeadsAnotherState, transferUnSeat };
