import { relationKey } from '../../../../shared/diplomacy/index.js';
import { listRelationHistory } from '../../repositories/diplomacy/relationHistoryRepository.js';
import { findTurnNumber, listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { loadStateProfiles } from './stateProfileService.js';

// Tabela "Mi i oni" i istorija odnosa para (REQ-SW-1391). Posljednja tacka istorije je sadasnja vrijednost.
async function getStateComparisonRecord(simulationIdValue, stateIdValue, otherIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const ownId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const otherId = parsePositiveInteger(otherIdValue, 'ID druge drzave');
  const profiles = await loadStateProfiles(simulationId, [ownId, otherId]);
  const own = profiles.get(ownId);
  const other = profiles.get(otherId);
  if (!own || !other || ownId === otherId) throw notFoundError('Drzave za poredjenje nisu pronadjene u ovoj simulaciji.', 'state_not_found');
  const turnNumber = await findTurnNumber(simulationId);
  const key = relationKey(ownId, otherId);
  const value = (await listRelationRows(simulationId)).find((row) => relationKey(row.stateAId, row.stateBId) === key)?.value ?? 0;
  return {
    turnNumber,
    own,
    other,
    relationHistory: [...(await listRelationHistory(simulationId, ownId, otherId, turnNumber)), { turnNumber, value }]
  };
}

export { getStateComparisonRecord };
