import { transferSimulationArmyGroupToArmy } from '../repositories/simulationArmyCrossGroupTransferRepository.js';
import { transferSimulationArmyWeaponStackToArmy } from '../repositories/simulationArmyCrossWeaponTransferRepository.js';
import {
  normalizeCrossArmyGroupTransferPayload,
  normalizeCrossArmyWeaponTransferPayload
} from './simulationArmyCrossTransferValidation.js';
import { parsePositiveInteger } from './simulationArmyStructureValidation.js';

async function transferSimulationArmyWeaponStackToArmyRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeCrossArmyWeaponTransferPayload(payload);

  return transferSimulationArmyWeaponStackToArmy(simulationId, armyId, stackId, normalizedPayload);
}

async function transferSimulationArmyGroupToArmyRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  const normalizedPayload = normalizeCrossArmyGroupTransferPayload(payload);

  return transferSimulationArmyGroupToArmy(simulationId, armyId, groupId, normalizedPayload);
}

export { transferSimulationArmyGroupToArmyRecord, transferSimulationArmyWeaponStackToArmyRecord };
