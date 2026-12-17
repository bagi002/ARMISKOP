import { requestWarApi } from './simulationWarsApiClient';

// Budzetske preporuke KF republikama: pregled, rucno slanje i preporuka republici (REQ-SW-874, REQ-SW-878, REQ-SW-880).
async function fetchConfederationBudgetRequests(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-requests`, {
    fallbackMessage: 'Budzetske preporuke republikama nisu dostupne.'
  });
}

async function sendConfederationBudgetRequest(simulationId, stateId, memberStateId, pots) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-requests`, {
    method: 'POST',
    body: { memberStateId, pots },
    fallbackMessage: 'Budzetska preporuka nije poslata.'
  });
}

async function fetchMemberBudgetRecommendation(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-recommendation`, {
    fallbackMessage: 'Preporuka KF za budzet nije dostupna.'
  });
}

export { fetchConfederationBudgetRequests, fetchMemberBudgetRecommendation, sendConfederationBudgetRequest };
