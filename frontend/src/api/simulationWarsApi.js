import { shareInFlightGet } from './sharedGetRequest';
import { requestWarApi } from './simulationWarsApiClient';

function warsPath(simulationId) {
  return `/simulations/${simulationId}/wars`;
}

async function fetchSimulationWars(simulationId) {
  const path = warsPath(simulationId);
  return shareInFlightGet(path, () => requestWarApi(path, {
    fallbackMessage: 'Ratovi u simulaciji trenutno nisu dostupni.'
  }), { simulationId });
}

async function createSimulationWar(simulationId, payload) {
  return requestWarApi(warsPath(simulationId), {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Došlo je do greške prilikom kreiranja rata.'
  });
}

async function previewSimulationWar(simulationId, payload) {
  return requestWarApi(`${warsPath(simulationId)}/preview`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Posljedice rata trenutno nisu dostupne.'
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
    fallbackMessage: 'Došlo je do greške prilikom izmjene rata.'
  });
}

async function addSimulationWarParticipants(simulationId, warId, payload) {
  return requestWarApi(`${warsPath(simulationId)}/${warId}/participants`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Došlo je do greške prilikom dodavanja učesnika.'
  });
}

async function createSimulationPeaceAgreement(simulationId, warId, payload) {
  return requestWarApi(`${warsPath(simulationId)}/${warId}/peace-agreements`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Došlo je do greške prilikom potpisivanja sporazuma.'
  });
}

export {
  addSimulationWarParticipants,
  createSimulationPeaceAgreement,
  createSimulationWar,
  fetchSimulationWarDetail,
  fetchSimulationWars,
  previewSimulationWar,
  updateSimulationWar
};
