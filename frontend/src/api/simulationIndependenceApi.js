import { requestWarApi } from './simulationWarsApiClient';

async function declareIndependence(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/declare-independence`, {
    method: 'POST',
    fallbackMessage: 'Proglašenje nezavisnosti nije uspjelo.'
  });
}

async function fetchIndependencePreview(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/independence-preview`, {
    fallbackMessage: 'Pregled izlaska nije dostupan.'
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
    fallbackMessage: 'Odgovor na nezavisnost nije uspio.'
  });
}

async function formConfederationRepublic(simulationId, stateId, payload) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/form-republic`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Formiranje republike nije uspjelo.'
  });
}

async function transferConfederationTerritory(simulationId, stateId, payload) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/transfer-territory`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Raspodjela teritorije nije uspjela.'
  });
}

async function convertStateToConfederation(simulationId, stateId, payload) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/convert-to-confederation`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Pretvaranje u konfederaciju nije uspjelo.'
  });
}

export {
  convertStateToConfederation,
  declareIndependence,
  fetchIndependenceCrises,
  fetchIndependencePreview,
  formConfederationRepublic,
  respondIndependenceCrisis,
  transferConfederationTerritory
};
