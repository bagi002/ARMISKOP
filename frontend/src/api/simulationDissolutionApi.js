import { requestWarApi } from './simulationWarsApiClient';

function pathFor(simulationId, stateId) {
  return `/simulations/${simulationId}/states/${stateId}/confederation-dissolution`;
}

function fetchDissolution(simulationId, stateId) {
  return requestWarApi(pathFor(simulationId, stateId), { fallbackMessage: 'Pregovori o raspuštanju nisu dostupni.' });
}

function changeDissolution(simulationId, stateId, body) {
  return requestWarApi(pathFor(simulationId, stateId), {
    method: 'POST', body, fallbackMessage: 'Izmjena pregovora nije sačuvana.'
  });
}

export { changeDissolution, fetchDissolution };
