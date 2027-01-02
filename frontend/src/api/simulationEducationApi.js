import { requestWarApi } from './simulationWarsApiClient';
import { payerField } from './investmentPayer';

async function buildCityUniversity(simulationId, cityId, { name, profile }, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/universities`, {
    method: 'POST',
    body: { name, profile, payer: payerField(payer) },
    fallbackMessage: 'Univerzitet nije izgrađen.'
  });
}

async function investInUniversity(simulationId, cityId, universityId, points, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/universities/${universityId}/invest`, {
    method: 'POST',
    body: { points, payer: payerField(payer) },
    fallbackMessage: 'Ulaganje u univerzitet nije uspjelo.'
  });
}

async function updateUniversity(simulationId, cityId, universityId, changes, payer) {
  return requestWarApi(`/simulations/${simulationId}/cities/${cityId}/universities/${universityId}`, {
    method: 'PATCH',
    body: { ...changes, payer: payerField(payer) },
    fallbackMessage: 'Univerzitet nije izmijenjen.'
  });
}

async function fetchDevelopmentCompanies(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/development-companies`, {
    fallbackMessage: 'Razvojne kompanije trenutno nisu dostupne.'
  });
}

async function fetchSimulationEngineers(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/engineers`, {
    fallbackMessage: 'Inženjeri trenutno nisu dostupni.'
  });
}

async function fetchSimulationEngineer(simulationId, engineerId) {
  return requestWarApi(`/simulations/${simulationId}/engineers/${engineerId}`, {
    fallbackMessage: 'Inženjer trenutno nije dostupan.'
  });
}

async function fetchSimulationUniversities(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/universities`, {
    fallbackMessage: 'Univerziteti trenutno nisu dostupni.'
  });
}

async function fetchStateUniversityFocus(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/university-focus`, {
    fallbackMessage: 'Univerziteti države trenutno nisu dostupni.'
  });
}

async function saveStateUniversityFocus(simulationId, stateId, body) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/university-focus`, {
    method: 'POST',
    body,
    fallbackMessage: 'Usmjerenje univerziteta nije sačuvano.'
  });
}

export {
  fetchDevelopmentCompanies,
  buildCityUniversity,
  fetchSimulationEngineer,
  fetchSimulationEngineers,
  fetchSimulationUniversities,
  fetchStateUniversityFocus,
  investInUniversity,
  saveStateUniversityFocus,
  updateUniversity
};
