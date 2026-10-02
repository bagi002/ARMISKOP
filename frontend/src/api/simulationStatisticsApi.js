import { requestWarApi } from './simulationWarsApiClient';

async function fetchSimulationStatistics(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/statistics`, {
    fallbackMessage: 'Statistika simulacije trenutno nije dostupna.'
  });
}

async function fetchIndustryStatistics(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/statistics/industry`, {
    fallbackMessage: 'Statistika marketa i kompanija trenutno nije dostupna.'
  });
}

export { fetchIndustryStatistics, fetchSimulationStatistics };
