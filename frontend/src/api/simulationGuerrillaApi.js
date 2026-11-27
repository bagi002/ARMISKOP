import { requestWarApi } from './simulationWarsApiClient';

// Gerila vlade u egzilu (REQ-SW-698).
async function fetchStateGuerrilla(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/guerrilla`, {
    fallbackMessage: 'Podaci o gerili trenutno nisu dostupni.'
  });
}

async function setStateGuerrilla(simulationId, stateId, groupIds, enabled) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/guerrilla`, {
    method: 'POST',
    body: { groupIds: groupIds.map(Number), enabled: Boolean(enabled) },
    fallbackMessage: 'Oznaka gerile nije promijenjena.'
  });
}

export { fetchStateGuerrilla, setStateGuerrilla };
