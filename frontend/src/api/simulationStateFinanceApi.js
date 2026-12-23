import { requestWarApi } from './simulationWarsApiClient';

async function fetchStateFinances(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/finances`, {
    fallbackMessage: 'Ekonomija države trenutno nije dostupna.'
  });
}

async function saveStateBudgetShares(simulationId, stateId, shares) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/budget-shares`, {
    method: 'POST',
    body: { shares },
    fallbackMessage: 'Procenti budžeta nisu sačuvani.'
  });
}

async function transferStateBudgetPot(simulationId, stateId, transfer) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/budget-pots/transfer`, {
    method: 'POST',
    body: transfer,
    fallbackMessage: 'Prenos između budžeta nije uspio.'
  });
}

// Budzeti vojski unutar kase Vojska (REQ-SW-387).
async function fetchArmyBudgets(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/army-budgets`, {
    fallbackMessage: 'Budžeti vojski trenutno nisu dostupni.'
  });
}

// Manjak opreme po vojsci za Pregled Odbrane (REQ-SW-1411).
async function fetchArmyShortages(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/army-shortages`, {
    fallbackMessage: 'Manjak opreme trenutno nije dostupan.'
  });
}

async function saveArmyBudgetShares(simulationId, stateId, shares) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/army-budgets/shares`, {
    method: 'POST',
    body: { shares },
    fallbackMessage: 'Procenti vojski nisu sačuvani.'
  });
}

async function transferArmyBudget(simulationId, stateId, transfer) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/army-budgets/transfer`, {
    method: 'POST',
    body: transfer,
    fallbackMessage: 'Prenos između budžeta vojski nije uspio.'
  });
}

// Prijevremena otplata kredita drzave ili MMF-a (REQ-SW-429).
async function repayStateDebt(simulationId, stateId, debt) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/debts/repay`, {
    method: 'POST',
    body: debt,
    fallbackMessage: 'Prijevremena otplata nije uspjela.'
  });
}

async function saveConfederationContributions(simulationId, stateId, body) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-contributions`, {
    method: 'PUT',
    body,
    fallbackMessage: 'Doprinosi članica nisu sačuvani.'
  });
}

// Pravila republika konfederacije (REQ-SW-611).
async function fetchConfederationRules(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-rules`, {
    fallbackMessage: 'Pravila republika nisu dostupna.'
  });
}

async function saveConfederationRules(simulationId, stateId, members) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/confederation-rules`, {
    method: 'PUT',
    body: { members },
    fallbackMessage: 'Pravila republika nisu sačuvana.'
  });
}

export {
  fetchArmyBudgets,
  fetchArmyShortages,
  fetchConfederationRules,
  saveConfederationRules,
  fetchStateFinances,
  repayStateDebt,
  saveArmyBudgetShares,
  saveConfederationContributions,
  saveStateBudgetShares,
  transferArmyBudget,
  transferStateBudgetPot
};
