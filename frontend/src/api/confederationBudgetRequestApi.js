import { requestWarApi } from './simulationWarsApiClient';

// Budzetski zahtjevi KF republikama: pregled i rucno slanje (REQ-SW-874, REQ-SW-878).
async function fetchConfederationBudgetRequests(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-requests`, {
    fallbackMessage: 'Budzetski zahtjevi republikama nisu dostupni.'
  });
}

async function sendConfederationBudgetRequest(simulationId, stateId, memberStateId, pots) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-requests`, {
    method: 'POST',
    body: { memberStateId, pots },
    fallbackMessage: 'Budzetski zahtjev nije poslat.'
  });
}

export { fetchConfederationBudgetRequests, sendConfederationBudgetRequest };
