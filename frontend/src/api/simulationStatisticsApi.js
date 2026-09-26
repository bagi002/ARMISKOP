import { requestWarApi } from './simulationWarsApiClient';

async function fetchSimulationStatistics(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/statistics`, {
    fallbackMessage: 'Statistika simulacije trenutno nije dostupna.'
  });
}

export { fetchSimulationStatistics };
