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

async function fetchStateIndicators(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/indicators`, {
    fallbackMessage: 'Pokazatelji države trenutno nisu dostupni.'
  });
}

export { fetchIndustryStatistics, fetchSimulationStatistics, fetchStateIndicators };
