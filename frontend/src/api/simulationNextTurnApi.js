import { requestWarApi } from './simulationWarsApiClient';

async function fetchNextTurnBattlePreview(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/next-turn/battle-preview`, {
    fallbackMessage: 'Predlog obračuna bitaka trenutno nije dostupan.'
  });
}

async function executeSimulationNextTurn(simulationId, payload = {}) {
  return requestWarApi(`/simulations/${simulationId}/next-turn`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Došlo je do greške prilikom izvršavanja sljedećeg poteza.'
  });
}

export { executeSimulationNextTurn, fetchNextTurnBattlePreview };
