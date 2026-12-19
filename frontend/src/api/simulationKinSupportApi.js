import { requestWarApi } from './simulationWarsApiClient';

const baseOf = (simulationId, stateId) => `/simulations/${simulationId}/states/${stateId}/national-support`;

function fetchKinSupport(simulationId, stateId) {
  return requestWarApi(baseOf(simulationId, stateId), { fallbackMessage: 'Podaci o sunarodnicima trenutno nisu dostupni.' });
}

// action: government | funds | uprising | birth-share | requests (zahtjev stvorenoj drzavi, REQ-SW-912)
function sendKinSupport(simulationId, stateId, action, body) {
  return requestWarApi(`${baseOf(simulationId, stateId)}/${action}`, { method: 'POST', body, fallbackMessage: 'Pomoć sunarodnicima nije izvršena.' });
}

export { fetchKinSupport, sendKinSupport };
