import { requestWarApi } from './simulationWarsApiClient';

async function fetchStateUprising(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/uprising`, {
    fallbackMessage: 'Podaci o ustanku trenutno nisu dostupni.'
  });
}

async function launchStateUprising(simulationId, stateId, targetStateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/uprising`, {
    method: 'POST',
    body: { targetStateId: Number(targetStateId) },
    fallbackMessage: 'Ustanak nije pokrenut.'
  });
}

export { fetchStateUprising, launchStateUprising };
