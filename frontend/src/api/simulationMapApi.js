import { shareInFlightGet } from './sharedGetRequest';
import { requestWarApi } from './simulationWarsApiClient';

async function fetchSimulationMap(simulationId, { signal } = {}) {
  const path = `/simulations/${simulationId}/map`;
  return shareInFlightGet(path, () => requestWarApi(path, {
    fallbackMessage: 'Mapa simulacije trenutno nije dostupna.'
  }), { simulationId, signal });
}

async function createSimulationMap(simulationId, payload) {
  return requestWarApi(`/simulations/${simulationId}/map`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Mapa nije napravljena.'
  });
}

export { createSimulationMap, fetchSimulationMap };
