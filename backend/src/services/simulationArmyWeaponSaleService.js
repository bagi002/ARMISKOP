import { sellSimulationArmyWeaponStack } from '../repositories/simulationArmyWeaponSaleRepository.js';
import { parsePositiveInteger } from './simulationArmyStructureValidation.js';
import { normalizeWeaponSalePayload } from './simulationArmyWeaponSaleValidation.js';

async function sellSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');

  return sellSimulationArmyWeaponStack(simulationId, armyId, stackId, normalizeWeaponSalePayload(payload));
}

export { sellSimulationArmyWeaponStackRecord };
