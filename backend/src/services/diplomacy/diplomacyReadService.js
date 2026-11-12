import { loadDiplomacyOverview, loadStateRelations } from '../../repositories/diplomacy/diplomacyReadRepository.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';

async function getDiplomacyOverviewRecord(simulationIdValue) {
  return loadDiplomacyOverview(parsePositiveInteger(simulationIdValue, 'ID simulacije'));
}

async function getStateRelationsRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const record = await loadStateRelations(simulationId, parsePositiveInteger(stateIdValue, 'ID drzave'));
  if (!record) throw notFoundError('Drzava nije pronadjena u diplomatiji ove simulacije.', 'state_not_found');
  return record;
}

export { getDiplomacyOverviewRecord, getStateRelationsRecord };
