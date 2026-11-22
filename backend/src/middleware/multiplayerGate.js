import { findSimulationPlayer, getSimulationMode } from '../repositories/simulationPlayerRepository.js';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { authorizeMultiplayerRequest } from '../services/multiplayer/authorizationRules.js';
import { runWithRequestWriteLock } from './writeMutex.js';

const modeCache = new Map();

async function resolveMode(simulationId) {
  if (!modeCache.has(simulationId)) {
    const mode = await getSimulationMode(simulationId);
    if (mode === null) return null;
    modeCache.set(simulationId, mode);
  }
  return modeCache.get(simulationId);
}

async function resolvePlayer(simulationId, request) {
  const playerId = Number(request.get('x-player-id'));
  if (!Number.isInteger(playerId) || playerId <= 0) return null;
  return findSimulationPlayer(simulationId, playerId);
}

async function authorizeAndContinue(request, response, next, simulationId, player) {
  const denial = await authorizeMultiplayerRequest({
    method: request.method,
    path: request.path,
    simulationId,
    player,
    body: request.body
  });
  if (denial) {
    response.status(403).json({ message: denial });
    return undefined;
  }
  return next();
}

// GM partija prolazi netaknuta; svaki mod sa sjedistima (REQ-SW-570) dobija igraca iz zaglavlja,
// proveru vlasnistva po tabeli pravila i serijalizovane izmene.
async function multiplayerGate(request, response, next) {
  try {
    const simulationId = Number(request.params.simulationId);
    if (!Number.isInteger(simulationId) || simulationId <= 0) return next();
    const mode = await resolveMode(simulationId);
    if (mode === null || !resolveModeCapabilities(mode).usesSeats) return next();
    const player = await resolvePlayer(simulationId, request);
    request.multiplayer = { simulationId, player, playerId: player?.id ?? null };
    const isWrite = request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS';
    const continueRequest = () => authorizeAndContinue(request, response, next, simulationId, player);
    if (!isWrite) return continueRequest();
    // ALS ostaje aktivan do kraja odgovora, pa runExclusive unutra ne deadlockuje.
    return runWithRequestWriteLock(response, continueRequest);
  } catch (error) {
    return next(error);
  }
}

function forgetSimulationMode(simulationId) {
  modeCache.delete(Number(simulationId));
}

export { forgetSimulationMode, multiplayerGate };
