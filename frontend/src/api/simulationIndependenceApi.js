import { requestWarApi } from './simulationWarsApiClient';

async function declareIndependence(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/declare-independence`, {
    method: 'POST',
    fallbackMessage: 'Proglasenje nezavisnosti nije uspelo.'
  });
}

async function fetchIndependenceCrises(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/independence-crises`, {
    fallbackMessage: 'Krize nezavisnosti nisu dostupne.'
  });
}

async function respondIndependenceCrisis(simulationId, crisisId, payload) {
  return requestWarApi(`/simulations/${simulationId}/independence-crises/${crisisId}/respond`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Odgovor na nezavisnost nije uspeo.'
  });
}

async function formConfederationRepublic(simulationId, stateId, payload) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/form-republic`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Formiranje republike nije uspelo.'
  });
}

async function transferConfederationTerritory(simulationId, stateId, payload) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/transfer-territory`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Raspodjela teritorije nije uspela.'
  });
}

async function convertStateToConfederation(simulationId, stateId, payload) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/convert-to-confederation`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Pretvaranje u konfederaciju nije uspelo.'
  });
}

export {
  convertStateToConfederation,
  declareIndependence,
  fetchIndependenceCrises,
  formConfederationRepublic,
  respondIndependenceCrisis,
  transferConfederationTerritory
};
