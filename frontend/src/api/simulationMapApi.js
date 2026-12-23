import { requestWarApi } from './simulationWarsApiClient';

async function fetchSimulationMap(simulationId, { signal } = {}) {
  return requestWarApi(`/simulations/${simulationId}/map`, {
    signal,
    fallbackMessage: 'Mapa simulacije trenutno nije dostupna.'
  });
}

async function createSimulationMap(simulationId, payload) {
  return requestWarApi(`/simulations/${simulationId}/map`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Mapa nije napravljena.'
  });
}

export { createSimulationMap, fetchSimulationMap };
