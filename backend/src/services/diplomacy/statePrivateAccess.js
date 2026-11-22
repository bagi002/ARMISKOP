import { mapStatePlayers } from '../../repositories/simulationPlayerRepository.js';

// Privatni dio Odnosa vide vlasnik i GM; player === undefined je GM partija bez sjedista.
async function canViewStatePrivate(simulationId, stateId, player) {
  if (player === undefined || player?.isGm) return true;
  if (!player) return false;
  return (await mapStatePlayers(simulationId)).get(stateId) === player.id;
}

export { canViewStatePrivate };
