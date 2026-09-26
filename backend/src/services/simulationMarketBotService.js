import { findSimulationById } from '../repositories/simulationRepository.js';
import { updateSimulationMarketBotSetting } from '../repositories/simulationMarketBotRepository.js';
import { refreshSimulationMarketBotOffer } from '../repositories/simulationMarketBotRefreshRepository.js';

function parsePositiveSimulationId(value) {
  const simulationId = Number(value);

  if (!Number.isInteger(simulationId) || simulationId <= 0) {
    throw new Error('ID simulacije mora biti pozitivan ceo broj.');
  }

  return simulationId;
}

function normalizeEnabledFlag(payload) {
  if (!payload || typeof payload !== 'object' || typeof payload.isEnabled !== 'boolean') {
    throw new Error('Polje isEnabled mora biti boolean vrednost.');
  }

  return payload.isEnabled;
}

async function updateSimulationMarketBotRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveSimulationId(simulationIdValue);
  const isEnabled = normalizeEnabledFlag(payload);
  await updateSimulationMarketBotSetting(simulationId, isEnabled);
  return findSimulationById(simulationId);
}

async function refreshSimulationMarketBotRecord(simulationIdValue) {
  const simulationId = parsePositiveSimulationId(simulationIdValue);
  await refreshSimulationMarketBotOffer(simulationId);
  return findSimulationById(simulationId);
}

export { refreshSimulationMarketBotRecord, updateSimulationMarketBotRecord };
