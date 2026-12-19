import { listSimulationPlayers } from '../../repositories/simulationPlayerRepository.js';
import {
  clearPlayerReady,
  findTurnNumber,
  listReadyPlayerIds,
  markPlayerReady
} from '../../repositories/simulationTurnReadinessRepository.js';
import { listPlayersWithoutState } from '../../repositories/unification/unificationRepository.js';
import { ensureExpectedTurn, findCompletedTurnNumber, isTurnProcessing } from '../simulationTurnGuard.js';
import { executeSimulationNextTurnRecord } from '../simulationNextTurnService.js';
import { loadDefaultBattleRounds } from './defaultBattleApprovals.js';
import { listProposals } from './multiplayerProposalService.js';

async function getMultiplayerStatus(simulationId) {
  const turnNumber = await findCompletedTurnNumber(simulationId);
  const [players, readyIds, proposals] = await Promise.all([
    listSimulationPlayers(simulationId),
    listReadyPlayerIds(simulationId, turnNumber),
    listProposals(simulationId)
  ]);
  // Igrac ciju je posljednju drzavu pripojio drugi ostaje posmatrac i ne ceka se (REQ-SW-643).
  const observers = await listPlayersWithoutState(simulationId);
  const active = players.filter((player) => !observers.has(player.id));
  return {
    turnNumber,
    processing: isTurnProcessing(simulationId),
    players: players.map((player) => ({ ...player, ready: observers.has(player.id) || readyIds.includes(player.id) })),
    allReady: active.length > 0 && active.every((player) => readyIds.includes(player.id)),
    proposals
  };
}

async function executeWhenAllReady(simulationId) {
  const status = await getMultiplayerStatus(simulationId);
  if (!status.allReady) return { executed: false, status };
  const battleRounds = await loadDefaultBattleRounds(simulationId);
  // expectedTurnNumber sprecava drugi "svi spremni" zahtev da obradi vec pomjeren potez (REQ-SW-520).
  await executeSimulationNextTurnRecord(simulationId, {
    battleRounds,
    expectedTurnNumber: status.turnNumber
  });
  return { executed: true, status: await getMultiplayerStatus(simulationId) };
}

// Svi spremni pokrecu jedan obracun; drugi konkurentni poziv dobija turn_in_progress / turn_already_processed.
// Izmjene se izvršavaju redom, pa potvrda poslata tokom obračuna stiže tek poslije njega: `expectedTurnNumber` je potez
// koji je igrač vidio, i ne smije pokrenuti naredni (REQ-SW-1213).
async function markReady(simulationId, playerId, expectedTurnNumber = null) {
  await ensureExpectedTurn(simulationId, expectedTurnNumber);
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
