import { requestWarApi } from './simulationWarsApiClient';

const baseOf = (simulationId, stateId) => `/simulations/${simulationId}/states/${stateId}/national-support`;

function fetchKinSupport(simulationId, stateId) {
  return requestWarApi(baseOf(simulationId, stateId), { fallbackMessage: 'Podaci o sunarodnicima trenutno nisu dostupni.' });
}

// action: government | funds | uprising | birth-share
function sendKinSupport(simulationId, stateId, action, body) {
  return requestWarApi(`${baseOf(simulationId, stateId)}/${action}`, { method: 'POST', body, fallbackMessage: 'Pomoc sunarodnicima nije izvrsena.' });
}

export { fetchKinSupport, sendKinSupport };
