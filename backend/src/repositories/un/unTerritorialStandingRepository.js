import { all } from '../../config/database.js';

const UN_TERRITORY_REQUIRED = 'Vlada u egzilu može u UN tek poslije mira u ratu ustanka i sticanja priznate teritorije.';

async function listStatesBlockedFromUn(simulationId) {
  const [map] = await all('SELECT holders, officials FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  const holders = map ? JSON.parse(map.holders).map(Number) : [];
  const held = new Set(holders);
  const recognized = new Set();
  if (map) JSON.parse(map.officials).forEach((owner, index) => {
    if (Number(owner) === holders[index]) recognized.add(Number(owner));
  });
  const records = await all(
    `SELECT s.id AS stateId, s.is_confederation AS federation, s.is_un_entity AS unEntity,
       s.absorbed_into_state_id AS absorbedInto, k.movement_state_id AS movementId,
       u.id AS uprisingId, w.completion_reason AS completionReason, w.status AS warStatus,
       participant.peace_agreement_id AS participantPeace
     FROM simulation_states s
     LEFT JOIN simulation_kin_movements k ON k.simulation_id = s.simulation_id AND k.movement_state_id = s.id
     LEFT JOIN simulation_uprisings u ON u.id = (
       SELECT recent.id FROM simulation_uprisings recent
       WHERE recent.simulation_id = s.simulation_id AND recent.state_id = s.id
       ORDER BY recent.turn_number DESC, recent.id DESC LIMIT 1
     )
     LEFT JOIN simulation_wars w ON w.id = u.war_id
     LEFT JOIN simulation_war_participants participant ON participant.war_id = w.id AND participant.state_id = s.id
     WHERE s.simulation_id = ?;`, [simulationId]
  );
  return new Set(records.filter((state) => {
    if (state.absorbedInto || state.unEntity) return true;
    if (state.federation) return false;
    if (map && !held.has(state.stateId)) return true;
    if (!state.movementId && !state.uprisingId) return false;
    const atPeace = state.participantPeace || (state.warStatus === 'completed' && state.completionReason === 'peace');
    return !atPeace || !recognized.has(state.stateId);
  }).map((state) => state.stateId));
}

async function ensureUnTerritorialStanding(simulationId, stateId) {
  if ((await listStatesBlockedFromUn(simulationId)).has(Number(stateId))) throw new Error(UN_TERRITORY_REQUIRED);
}

export { ensureUnTerritorialStanding, listStatesBlockedFromUn };
