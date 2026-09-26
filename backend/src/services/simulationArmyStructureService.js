import {
  createSimulationArmyGroup,
  deleteSimulationArmyGroup,
  updateSimulationArmyGroup
} from '../repositories/simulationArmyStructureGroupRepository.js';
import { convertSimulationArmyGroupType } from '../repositories/simulationArmyStructureGroupConversionRepository.js';
import { normalizeConvertArmyGroupPayload } from './simulationArmyGroupConversionValidation.js';
import { ensureGroupIdentityNotEngaged } from '../repositories/simulationBattleLockRepository.js';
import {
  createSimulationArmyWeaponStack,
  modernizeSimulationArmyWeaponStack,
  retireSimulationArmyWeaponStack,
  transferSimulationArmyWeaponStack
} from '../repositories/simulationArmyStructureWeaponRepository.js';
import {
  normalizeCreateArmyGroupPayload,
  normalizeCreateWeaponStackPayload,
  normalizeModernizeWeaponStackPayload,
  normalizeRetireWeaponStackPayload,
  normalizeTransferWeaponStackPayload,
  normalizeUpdateArmyGroupPayload,
  parsePositiveInteger
} from './simulationArmyStructureValidation.js';

async function createSimulationArmyGroupRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const normalizedPayload = normalizeCreateArmyGroupPayload(payload);

  return createSimulationArmyGroup(simulationId, armyId, normalizedPayload);
}

async function updateSimulationArmyGroupRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  const normalizedPayload = normalizeUpdateArmyGroupPayload(payload);

  return updateSimulationArmyGroup(simulationId, armyId, groupId, normalizedPayload);
}

async function convertSimulationArmyGroupTypeRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  const normalizedPayload = normalizeConvertArmyGroupPayload(payload);

  await ensureGroupIdentityNotEngaged(groupId);

  return convertSimulationArmyGroupType(simulationId, armyId, groupId, normalizedPayload);
}

async function deleteSimulationArmyGroupRecord(simulationIdValue, armyIdValue, groupIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');

  await ensureGroupIdentityNotEngaged(groupId);

  return deleteSimulationArmyGroup(simulationId, armyId, groupId);
}

async function createSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const normalizedPayload = normalizeCreateWeaponStackPayload(payload);

  return createSimulationArmyWeaponStack(simulationId, armyId, normalizedPayload);
}

async function transferSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeTransferWeaponStackPayload(payload);

  return transferSimulationArmyWeaponStack(simulationId, armyId, stackId, normalizedPayload);
}

async function retireSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeRetireWeaponStackPayload(payload);

  return retireSimulationArmyWeaponStack(simulationId, armyId, stackId, normalizedPayload);
}

async function modernizeSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeModernizeWeaponStackPayload(payload);

  return modernizeSimulationArmyWeaponStack(simulationId, armyId, stackId, normalizedPayload);
}

export {
  convertSimulationArmyGroupTypeRecord,
  createSimulationArmyGroupRecord,
  createSimulationArmyWeaponStackRecord,
  deleteSimulationArmyGroupRecord,
  modernizeSimulationArmyWeaponStackRecord,
  retireSimulationArmyWeaponStackRecord,
  transferSimulationArmyWeaponStackRecord,
  updateSimulationArmyGroupRecord
};
