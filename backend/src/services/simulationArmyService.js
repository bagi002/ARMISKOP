import {
  createSimulationArmy,
  deleteSimulationArmy,
  findSimulationArmyById
} from '../repositories/simulationArmyRepository.js';
import { ensureArmyNotEngaged } from '../repositories/simulationBattleLockRepository.js';

function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} mora biti pozitivan ceo broj.`);
  }

  return parsed;
}

function normalizeArmyPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci vojske su neispravni.');
  }

  const normalizedName = payload.name?.trim();

  if (!normalizedName) {
    throw new Error('Naziv vojske je obavezan.');
  }

  const stateId = parsePositiveInteger(payload.stateId, 'ID drzave');

  return {
    name: normalizedName,
    stateId
  };
}

async function createSimulationArmyRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const normalizedPayload = normalizeArmyPayload(payload);
  return createSimulationArmy(simulationId, normalizedPayload);
}

async function getSimulationArmyRecordById(simulationIdValue, armyIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const army = await findSimulationArmyById(simulationId, armyId);

  if (!army) {
    throw new Error('Vojska nije pronadjena u ovoj simulaciji.');
  }

  return army;
}

async function deleteSimulationArmyRecord(simulationIdValue, armyIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');

  await ensureArmyNotEngaged(armyId);

  return deleteSimulationArmy(simulationId, armyId);
}

export { createSimulationArmyRecord, deleteSimulationArmyRecord, getSimulationArmyRecordById };
