import { requestWarApi } from './simulationWarsApiClient';

// Jedinice poslate savezniku (REQ-SW-936, REQ-SW-939); odgovor slanja i povratka nosi i jedinice mape.
function basePath(simulationId, senderStateId) {
  return `/simulations/${simulationId}/states/${senderStateId}/allied-deployments`;
}

async function fetchAlliedDeployments(simulationId, senderStateId) {
  return requestWarApi(basePath(simulationId, senderStateId), { fallbackMessage: 'Poslate jedinice nisu ucitane.' });
}

async function sendUnitToAlly(simulationId, senderStateId, { groupId, recipientStateId }) {
  return requestWarApi(basePath(simulationId, senderStateId), {
    method: 'POST',
    body: { groupId, recipientStateId },
    fallbackMessage: 'Jedinica nije poslata savezniku.'
  });
}

async function returnUnitFromAlly(simulationId, senderStateId, deploymentId) {
  return requestWarApi(`${basePath(simulationId, senderStateId)}/${deploymentId}/return`, {
    method: 'POST',
    fallbackMessage: 'Jedinica nije vracena.'
  });
}

export { fetchAlliedDeployments, returnUnitFromAlly, sendUnitToAlly };
