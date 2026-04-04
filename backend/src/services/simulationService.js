import { createSimulation, findSimulationById, listSimulations } from '../repositories/simulationRepository.js';
import { executeSimulationNextTurn } from '../repositories/simulationTurnRepository.js';

function resolveBudgetValue(stateDraft) {
  if (stateDraft.startingBudgetEur !== undefined) {
    return Number(stateDraft.startingBudgetEur);
  }

  return Number(stateDraft.startingBudget);
}

function resolveTerritoryValue(stateDraft) {
  if (stateDraft.territoryKm2 !== undefined) {
    return Number(stateDraft.territoryKm2);
  }

  return Number(stateDraft.territories);
}

function validateStateDraft(stateDraft, index) {
  const stateNumber = index + 1;
  const budgetEur = resolveBudgetValue(stateDraft);
  const territoryKm2 = resolveTerritoryValue(stateDraft);

  if (!stateDraft.name || stateDraft.name.trim() === '') {
    throw new Error(`Drzava #${stateNumber} mora imati naziv.`);
  }

  if (!Number.isFinite(budgetEur) || budgetEur < 0) {
    throw new Error(`Drzava #${stateNumber} ima neispravan pocetni budzet u EUR.`);
  }

  if (!Number.isInteger(territoryKm2) || territoryKm2 < 0) {
    throw new Error(`Drzava #${stateNumber} ima neispravnu teritoriju u km^2.`);
  }
}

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

  const normalizedStates = payload.states.map((stateDraft, index) => {
    validateStateDraft(stateDraft, index);

    return {
      name: stateDraft.name.trim(),
      startingBudgetEur: resolveBudgetValue(stateDraft),
      territoryKm2: resolveTerritoryValue(stateDraft)
    };
  });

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
  const simulationId = Number(value);

  if (!Number.isInteger(simulationId) || simulationId <= 0) {
    throw new Error('ID simulacije mora biti pozitivan ceo broj.');
  }

  return simulationId;
}

async function listSimulationRecords() {
  return listSimulations();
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

export { createSimulationRecord, executeSimulationNextTurnRecord, getSimulationRecordById, listSimulationRecords };
