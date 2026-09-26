import { requestWarApi } from './simulationWarsApiClient';

function battlesPath(simulationId, warId) {
  return `/simulations/${simulationId}/wars/${warId}/battles`;
}

async function createSimulationBattle(simulationId, warId, payload) {
  return requestWarApi(battlesPath(simulationId, warId), {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom kreiranja bitke.'
  });
}

async function fetchSimulationBattleDetail(simulationId, warId, battleId) {
  return requestWarApi(`${battlesPath(simulationId, warId)}/${battleId}`, {
    fallbackMessage: 'Detalji bitke trenutno nisu dostupni.'
  });
}

async function addSimulationBattleReinforcements(simulationId, warId, battleId, payload) {
  return requestWarApi(`${battlesPath(simulationId, warId)}/${battleId}/reinforcements`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom slanja pojacanja.'
  });
}

async function withdrawSimulationBattleUnits(simulationId, warId, battleId, payload) {
  return requestWarApi(`${battlesPath(simulationId, warId)}/${battleId}/withdrawals`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom povlacenja jedinica.'
  });
}

async function concludeSimulationBattle(simulationId, warId, battleId, payload) {
  return requestWarApi(`${battlesPath(simulationId, warId)}/${battleId}/conclude`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom zavrsetka bitke.'
  });
}

export {
  addSimulationBattleReinforcements,
  concludeSimulationBattle,
  createSimulationBattle,
  fetchSimulationBattleDetail,
  withdrawSimulationBattleUnits
};
