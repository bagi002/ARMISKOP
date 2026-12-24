import {
  createSimulationArmy,
  deleteSimulationArmy,
  findSimulationArmyById
} from '../repositories/simulationArmyRepository.js';
import { ensureArmyNotEngaged } from '../repositories/simulationBattleLockRepository.js';
import { renameSimulationArmy } from '../repositories/simulationArmyRenameRepository.js';

function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} mora biti pozitivan cijeli broj.`);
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

  const stateId = parsePositiveInteger(payload.stateId, 'ID države');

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
    throw new Error('Vojska nije pronađena u ovoj simulaciji.');
  }

  return army;
}

const MAX_ARMY_NAME_LENGTH = 60;

async function renameSimulationArmyRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const name = String(payload?.name ?? '').trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Naziv vojske je obavezan.');
  if (name.length > MAX_ARMY_NAME_LENGTH) throw new Error(`Naziv vojske može imati najviše ${MAX_ARMY_NAME_LENGTH} znakova.`);
  return renameSimulationArmy(simulationId, armyId, name);
}

async function deleteSimulationArmyRecord(simulationIdValue, armyIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');

  await ensureArmyNotEngaged(armyId);

  return deleteSimulationArmy(simulationId, armyId);
}

export { createSimulationArmyRecord, deleteSimulationArmyRecord, getSimulationArmyRecordById, renameSimulationArmyRecord };
