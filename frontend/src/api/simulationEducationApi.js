import { requestWarApi } from './simulationWarsApiClient';
import { payerField } from './investmentPayer';

async function buildCityUniversity(simulationId, cityId, { name, profile }, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/universities`, {
    method: 'POST',
    body: { name, profile, payer: payerField(payer) },
    fallbackMessage: 'Univerzitet nije izgradjen.'
  });
}

async function investInUniversity(simulationId, cityId, universityId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/universities/${universityId}/invest`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u univerzitet nije uspelo.'
  });
}

async function updateUniversity(simulationId, cityId, universityId, changes) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/universities/${universityId}`, {
    method: 'PATCH',
    body: changes,
    fallbackMessage: 'Univerzitet nije izmenjen.'
  });
}

async function fetchSimulationEngineers(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/engineers`, {
    fallbackMessage: 'Inzenjeri trenutno nisu dostupni.'
  });
}

async function fetchSimulationEngineer(simulationId, engineerId) {
  return requestWarApi(`/simulations/${simulationId}/engineers/${engineerId}`, {
    fallbackMessage: 'Inzenjer trenutno nije dostupan.'
  });
}

async function fetchSimulationUniversities(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/universities`, {
    fallbackMessage: 'Univerziteti trenutno nisu dostupni.'
  });
}

export {
  buildCityUniversity,
  fetchSimulationEngineer,
  fetchSimulationEngineers,
  fetchSimulationUniversities,
  investInUniversity,
  updateUniversity
};
