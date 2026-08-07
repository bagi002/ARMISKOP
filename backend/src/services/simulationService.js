import {
  createSimulation,
  deleteSimulation,
  findSimulationById,
  listSimulations
} from '../repositories/simulationRepository.js';
import { executeSimulationNextTurn } from '../repositories/simulationTurnRepository.js';
import { normalizeCreateSimulationStateDraft, parsePositiveInteger } from './simulationStatePayload.js';

function normalizeCreateSimulationPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Payload za kreiranje simulacije je neispravan.');
  }

  if (!payload.name || payload.name.trim() === '') {
    throw new Error('Naziv simulacije je obavezan.');
  }

  if (!Number.isInteger(payload.startYear) || payload.startYear < 1900 || payload.startYear > 2500) {
    throw new Error('Pocetna godina mora biti ceo broj izmedju 1900 i 2500.');
  }

  if (!Array.isArray(payload.states) || payload.states.length === 0) {
    throw new Error('Potrebno je uneti bar jednu drzavu.');
  }

  const normalizedStates = payload.states.map(normalizeCreateSimulationStateDraft);

  return {
    name: payload.name.trim(),
    startYear: payload.startYear,
    states: normalizedStates
  };
}

async function createSimulationRecord(payload) {
  const normalizedPayload = normalizeCreateSimulationPayload(payload);
  return createSimulation(normalizedPayload);
}

function parseSimulationId(value) {
  return parsePositiveInteger(value, 'ID simulacije');
}

async function listSimulationRecords() {
  return listSimulations();
}

async function deleteSimulationRecord(simulationIdValue) {
  const simulationId = parseSimulationId(simulationIdValue);
  await deleteSimulation(simulationId);

  return {
    id: simulationId
  };
}

async function getSimulationRecordById(simulationIdValue) {
  const simulationId = parseSimulationId(simulationIdValue);
  const simulation = await findSimulationById(simulationId);

  if (!simulation) {
    throw new Error('Simulacija nije pronadjena.');
  }

  return simulation;
}

async function executeSimulationNextTurnRecord(simulationIdValue) {
  const simulationId = parseSimulationId(simulationIdValue);
  return executeSimulationNextTurn(simulationId);
}

export {
  createSimulationRecord,
  deleteSimulationRecord,
  executeSimulationNextTurnRecord,
  getSimulationRecordById,
  listSimulationRecords
};
