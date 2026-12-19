import { requestWarApi } from './simulationWarsApiClient';

async function foundSimulationCity(simulationId, stateId, payload) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/cities`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Osnivanje grada nije uspjelo.'
  });
}

export { foundSimulationCity };
