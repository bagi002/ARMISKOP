import { requestWarApi } from './simulationWarsApiClient';

// Budzetske preporuke KF republikama: pregled, rucno slanje i preporuka republici (REQ-SW-874, REQ-SW-878, REQ-SW-880).
async function fetchConfederationBudgetRequests(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-requests`, {
    fallbackMessage: 'Budžetske preporuke republikama nisu dostupne.'
  });
}

async function sendConfederationBudgetRequest(simulationId, stateId, memberStateId, pots, { targetShares = null, note = '' } = {}) {
  const body = { memberStateId, pots };
  if (targetShares) body.targetShares = targetShares;
  if (typeof note === 'string' && note.trim()) body.note = note.trim();
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-requests`, {
    method: 'POST',
    body,
    fallbackMessage: 'Budžetska preporuka nije poslata.'
  });
}

async function sendConfederationBudgetRequestToAll(simulationId, stateId, pots, { targetShares = null, note = '' } = {}) {
  const body = { sendToAll: true, pots };
  if (targetShares) body.targetShares = targetShares;
  if (typeof note === 'string' && note.trim()) body.note = note.trim();
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-requests`, {
    method: 'POST',
    body,
    fallbackMessage: 'Budžetske preporuke nisu poslate republikama.'
  });
}

async function fetchMemberBudgetRecommendation(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-budget-recommendation`, {
    fallbackMessage: 'Preporuka KF za budžet nije dostupna.'
  });
}

export {
  fetchConfederationBudgetRequests,
  fetchMemberBudgetRecommendation,
  sendConfederationBudgetRequest,
  sendConfederationBudgetRequestToAll
};
