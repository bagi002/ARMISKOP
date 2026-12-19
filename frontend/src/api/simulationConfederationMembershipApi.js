import { requestWarApi } from './simulationWarsApiClient';

async function fetchConfederationMembership(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-members`, {
    fallbackMessage: 'Članice konfederacije nisu dostupne.'
  });
}

async function admitConfederationMember(simulationId, stateId, body) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-members`, {
    method: 'POST',
    body,
    fallbackMessage: 'Prijem članice nije uspio.'
  });
}

async function openConfederationRightsProposal(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-rights-proposal`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Predlog uslova nije otvoren.'
  });
}

export { admitConfederationMember, fetchConfederationMembership, openConfederationRightsProposal };
