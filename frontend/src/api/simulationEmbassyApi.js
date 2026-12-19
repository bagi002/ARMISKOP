import { requestWarApi } from './simulationWarsApiClient';

const baseOf = (simulationId, stateId, hostId) => `/simulations/${simulationId}/states/${stateId}/embassies/${hostId}`;

function fetchEmbassy(simulationId, stateId, hostId) {
  return requestWarApi(baseOf(simulationId, stateId, hostId), { fallbackMessage: 'Ambasada trenutno nije dostupna.' });
}

// action: invest | diplomats | diplomats/recall
function sendEmbassyAction(simulationId, stateId, hostId, action, body) {
  return requestWarApi(`${baseOf(simulationId, stateId, hostId)}/${action}`, { method: 'POST', body, fallbackMessage: 'Radnja ambasade nije izvršena.' });
}

export { fetchEmbassy, sendEmbassyAction };
