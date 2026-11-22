import { all } from '../../config/database.js';
import { findStateFlags } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { notFoundError } from '../warErrors.js';

async function listRemainingFederalStateIds(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT member_state_id FROM simulation_confederation_members
     WHERE simulation_id = ? AND confederation_state_id = ?;`,
    [simulationId, confederationStateId]
  );
  return [Number(confederationStateId), ...rows.map((row) => Number(row.member_state_id))];
}

async function loadNamedState(simulationId, stateId) {
  const state = await findStateFlags(simulationId, stateId);
  if (!state) throw notFoundError('Drzava nije pronadjena.', 'state_missing');
  return state;
}

export { listRemainingFederalStateIds, loadNamedState };
