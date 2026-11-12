import { listSimulationPlayers } from '../../repositories/simulationPlayerRepository.js';
import {
  clearPlayerReady,
  findTurnNumber,
  listReadyPlayerIds,
  markPlayerReady
} from '../../repositories/simulationTurnReadinessRepository.js';
import { executeSimulationNextTurnRecord } from '../simulationNextTurnService.js';
import { loadDefaultBattleRounds } from './defaultBattleApprovals.js';
import { listProposals } from './multiplayerProposalService.js';

async function getMultiplayerStatus(simulationId) {
  const turnNumber = await findTurnNumber(simulationId);
  const [players, readyIds, proposals] = await Promise.all([
    listSimulationPlayers(simulationId),
    listReadyPlayerIds(simulationId, turnNumber),
    listProposals(simulationId)
  ]);
  return {
    turnNumber,
    players: players.map((player) => ({ ...player, ready: readyIds.includes(player.id) })),
    allReady: players.length > 0 && players.every((player) => readyIds.includes(player.id)),
    proposals
  };
}

async function executeWhenAllReady(simulationId) {
  const status = await getMultiplayerStatus(simulationId);
  if (!status.allReady) return { executed: false, status };
  const battleRounds = await loadDefaultBattleRounds(simulationId);
  await executeSimulationNextTurnRecord(simulationId, { battleRounds });
  return { executed: true, status: await getMultiplayerStatus(simulationId) };
}

// Poziva se pod globalnim zakljucavanjem izmena, pa potez ne moze biti pokrenut dvaput.
async function markReady(simulationId, playerId) {
  const turnNumber = await findTurnNumber(simulationId);
  await markPlayerReady(simulationId, playerId, turnNumber);
  return executeWhenAllReady(simulationId);
}

async function markNotReady(simulationId, playerId) {
  const turnNumber = await findTurnNumber(simulationId);
  await clearPlayerReady(simulationId, playerId, turnNumber);
  return { executed: false, status: await getMultiplayerStatus(simulationId) };
}

export { getMultiplayerStatus, markNotReady, markReady };
