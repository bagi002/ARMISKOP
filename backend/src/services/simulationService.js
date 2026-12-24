import {
  createSimulation,
  deleteSimulation,
  findSimulationById,
  listSimulations
} from '../repositories/simulationRepository.js';
import { normalizeCreateSimulationStateDraft, parsePositiveInteger } from './simulationStatePayload.js';
import { attachCreationColors, normalizeMapLayoutPayload } from './simulationMapPayload.js';
import { normalizeMultiplayerCreation } from './multiplayer/multiplayerCreationPayload.js';
import { loadStateKnowledge } from './education/knowledgeIndexService.js';
import { normalizeNationalitySetup } from './nationality/nationalitySetupPayload.js';
import { START_YEAR_MESSAGE, isValidStartYear } from '../../../shared/game/index.js';

function normalizeCreateSimulationPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Payload za kreiranje simulacije je neispravan.');
  }

  if (!payload.name || payload.name.trim() === '') {
    throw new Error('Naziv simulacije je obavezan.');
  }

  if (!isValidStartYear(payload.startYear)) {
    throw new Error(START_YEAR_MESSAGE);
  }

  if (!Array.isArray(payload.states) || payload.states.length === 0) {
    throw new Error('Potrebno je unijeti bar jednu državu.');
  }

  const normalizedStates = attachCreationColors(payload.states, payload.states.map(normalizeCreateSimulationStateDraft));

  return {
    name: payload.name.trim(),
    startYear: payload.startYear,
    states: normalizedStates,
    map: normalizeMapLayoutPayload(payload.map),
    nationalitySetup: normalizeNationalitySetup(payload.nationalitySetup, normalizedStates),
    ...(payload.ownershipByKey ? { ownershipByKey: payload.ownershipByKey } : {}),
    ...normalizeMultiplayerCreation(payload)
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
    throw new Error('Simulacija nije pronađena.');
  }

  const { byState } = await loadStateKnowledge(simulationId);
  return {
    ...simulation,
    states: (simulation.states ?? []).map((state) => ({ ...state, knowledgeIndex: byState.get(Number(state.id))?.index ?? 0 }))
  };
}

export {
  createSimulationRecord,
  deleteSimulationRecord,
  getSimulationRecordById,
  listSimulationRecords
};
