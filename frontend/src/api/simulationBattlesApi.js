import { requestWarApi } from './simulationWarsApiClient';

function battlesPath(simulationId, warId) {
  return `/simulations/${simulationId}/wars/${warId}/battles`;
}

async function fetchSimulationBattleDetail(simulationId, warId, battleId) {
  return requestWarApi(`${battlesPath(simulationId, warId)}/${battleId}`, {
    fallbackMessage: 'Detalji bitke trenutno nisu dostupni.'
  });
}

// Ime bitke susreta se moze izmijeniti (REQ-SW-353).
async function renameSimulationBattle(simulationId, warId, battleId, name) {
  return requestWarApi(`${battlesPath(simulationId, warId)}/${battleId}`, {
    method: 'PATCH',
    body: { name },
    fallbackMessage: 'Doslo je do greske prilikom promjene imena bitke.'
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

export { concludeSimulationBattle, fetchSimulationBattleDetail, renameSimulationBattle, withdrawSimulationBattleUnits };
