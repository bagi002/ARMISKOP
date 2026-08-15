import { transferSimulationArmyGroupToArmy } from '../repositories/simulationArmyCrossGroupTransferRepository.js';
import {
  transferSimulationArmyWeaponStacksToArmy,
  transferSimulationArmyWeaponStackToArmy
} from '../repositories/simulationArmyCrossWeaponTransferRepository.js';
import { ensureGroupNotEngaged, ensureStackNotEngaged } from '../repositories/simulationBattleLockRepository.js';
import {
  normalizeCrossArmyGroupTransferPayload,
  normalizeCrossArmyWeaponBatchTransferPayload,
  normalizeCrossArmyWeaponTransferPayload
} from './simulationArmyCrossTransferValidation.js';
import { parsePositiveInteger } from './simulationArmyStructureValidation.js';

async function ensureTransferTargetsUnlocked(normalizedPayload) {
  await ensureGroupNotEngaged(normalizedPayload.targetGroupId);

  for (const item of normalizedPayload.holdingDistribution ?? []) {
    await ensureGroupNotEngaged(item.groupId);
  }
}

async function transferSimulationArmyWeaponStackToArmyRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeCrossArmyWeaponTransferPayload(payload);

  await ensureStackNotEngaged(stackId);
  await ensureTransferTargetsUnlocked(normalizedPayload);

  return transferSimulationArmyWeaponStackToArmy(simulationId, armyId, stackId, normalizedPayload);
}

async function transferSimulationArmyWeaponStacksToArmyRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const normalizedPayload = normalizeCrossArmyWeaponBatchTransferPayload(payload);

  for (const transfer of normalizedPayload.transfers) {
    await ensureStackNotEngaged(transfer.stackId);
  }

  await ensureTransferTargetsUnlocked(normalizedPayload);

  return transferSimulationArmyWeaponStacksToArmy(simulationId, armyId, normalizedPayload);
}

async function transferSimulationArmyGroupToArmyRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  const normalizedPayload = normalizeCrossArmyGroupTransferPayload(payload);

  await ensureGroupNotEngaged(groupId);
  await ensureGroupNotEngaged(normalizedPayload.targetParentGroupId);

  return transferSimulationArmyGroupToArmy(simulationId, armyId, groupId, normalizedPayload);
}

export {
  transferSimulationArmyGroupToArmyRecord,
  transferSimulationArmyWeaponStacksToArmyRecord,
  transferSimulationArmyWeaponStackToArmyRecord
};
