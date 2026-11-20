import { requestWarApi } from './simulationWarsApiClient';

async function fetchConfederationMembership(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-members`, {
    fallbackMessage: 'Clanice konfederacije nisu dostupne.'
  });
}

async function admitConfederationMember(simulationId, stateId, body) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-members`, {
    method: 'POST',
    body,
    fallbackMessage: 'Prijem clanice nije uspio.'
  });
}

export { admitConfederationMember, fetchConfederationMembership };
