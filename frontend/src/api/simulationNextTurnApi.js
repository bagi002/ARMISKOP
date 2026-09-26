import { requestWarApi } from './simulationWarsApiClient';

async function fetchNextTurnBattlePreview(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/next-turn/battle-preview`, {
    fallbackMessage: 'Predlog obracuna bitaka trenutno nije dostupan.'
  });
}

async function executeSimulationNextTurn(simulationId, payload = {}) {
  return requestWarApi(`/simulations/${simulationId}/next-turn`, {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Doslo je do greske prilikom izvrsavanja sledeceg poteza.'
  });
}

export { executeSimulationNextTurn, fetchNextTurnBattlePreview };
