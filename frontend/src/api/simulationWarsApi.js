import { requestWarApi } from './simulationWarsApiClient';

function warsPath(simulationId) {
  return `/simulations/${simulationId}/wars`;
}

async function fetchSimulationWars(simulationId) {
  return requestWarApi(warsPath(simulationId), {
    fallbackMessage: 'Ratovi u simulaciji trenutno nisu dostupni.'
  });
}

async function createSimulationWar(simulationId, payload) {
  return requestWarApi(warsPath(simulationId), {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom kreiranja rata.'
  });
}

async function fetchSimulationWarDetail(simulationId, warId) {
  return requestWarApi(`${warsPath(simulationId)}/${warId}`, {
    fallbackMessage: 'Detalji rata trenutno nisu dostupni.'
  });
}

async function updateSimulationWar(simulationId, warId, payload) {
  return requestWarApi(`${warsPath(simulationId)}/${warId}`, {
    method: 'PATCH',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom izmene rata.'
  });
}

async function addSimulationWarParticipants(simulationId, warId, payload) {
  return requestWarApi(`${warsPath(simulationId)}/${warId}/participants`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom dodavanja ucesnika.'
  });
}

async function createSimulationPeaceAgreement(simulationId, warId, payload) {
  return requestWarApi(`${warsPath(simulationId)}/${warId}/peace-agreements`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom potpisivanja sporazuma.'
  });
}

export {
  addSimulationWarParticipants,
  createSimulationPeaceAgreement,
  createSimulationWar,
  fetchSimulationWarDetail,
  fetchSimulationWars,
  updateSimulationWar
};
