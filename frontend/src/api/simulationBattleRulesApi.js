import { requestWarApi } from './simulationWarsApiClient';

// Pravila bitaka po simulaciji (REQ-SW-358) i vazduhoplovne baze (REQ-SW-357).
async function fetchBattleRules(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/battle-rules`, {
    fallbackMessage: 'Pravila bitaka trenutno nisu dostupna.'
  });
}

async function updateBattleRules(simulationId, rules) {
  return requestWarApi(`/simulations/${simulationId}/battle-rules`, {
    method: 'PUT',
    body: rules,
    fallbackMessage: 'Pravila bitaka nisu sacuvana.'
  });
}

async function buildSimulationAirBase(simulationId, stateId, cell) {
  return requestWarApi(`/simulations/${simulationId}/air-bases`, {
    method: 'POST',
    body: { stateId, cell },
    fallbackMessage: 'Vazduhoplovna baza nije izgradjena.'
  });
}

export { buildSimulationAirBase, fetchBattleRules, updateBattleRules };
