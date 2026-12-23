import { resolveEnemyStates } from '../../../../shared/movement/index.js';
import { resolveUnMandateEnemyIds } from '../un/unMandateEnemyRepository.js';
import { loadMovementRelations } from './movementRelationsRepository.js';

// Da li je vojska države u ratu (REQ-SW-1433), po istom pravilu po kojem general bira mirnodopski raspored: država ili njena
// konfederacija ima neprijatelja, a UN samo po važećem mandatu.
async function isStateAtWar(simulationId, stateId) {
  const { relations, isUnEntity } = await loadMovementRelations(simulationId);
  if (isUnEntity.has(Number(stateId))) return (await resolveUnMandateEnemyIds(simulationId)).length > 0;
  return resolveEnemyStates(relations, stateId).size > 0;
}

export { isStateAtWar };
