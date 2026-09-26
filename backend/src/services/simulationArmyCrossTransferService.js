import { transferSimulationArmyGroupToArmy } from '../repositories/simulationArmyCrossGroupTransferRepository.js';
import {
  transferSimulationArmyWeaponStacksToArmy,
  transferSimulationArmyWeaponStackToArmy
} from '../repositories/simulationArmyCrossWeaponTransferRepository.js';
import { ensureGroupIdentityNotEngaged } from '../repositories/simulationBattleLockRepository.js';
import {
  normalizeCrossArmyGroupTransferPayload,
  normalizeCrossArmyWeaponBatchTransferPayload,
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

async function transferSimulationArmyWeaponStacksToArmyRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const normalizedPayload = normalizeCrossArmyWeaponBatchTransferPayload(payload);

  return transferSimulationArmyWeaponStacksToArmy(simulationId, armyId, normalizedPayload);
}

async function transferSimulationArmyGroupToArmyRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  const normalizedPayload = normalizeCrossArmyGroupTransferPayload(payload);

  await ensureGroupIdentityNotEngaged(groupId);

  return transferSimulationArmyGroupToArmy(simulationId, armyId, groupId, normalizedPayload);
}

export {
  transferSimulationArmyGroupToArmyRecord,
  transferSimulationArmyWeaponStacksToArmyRecord,
  transferSimulationArmyWeaponStackToArmyRecord
};
