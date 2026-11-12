import { findSimulationPlayer, getSimulationMode } from '../repositories/simulationPlayerRepository.js';
import { authorizeMultiplayerRequest } from '../services/multiplayer/authorizationRules.js';
import { acquireWriteLock, holdLockUntilResponse } from './writeMutex.js';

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

// Obicna simulacija prolazi netaknuta; multiplayer dobija igraca iz zaglavlja,
// proveru vlasnistva po tabeli pravila i serijalizovane izmene.
async function multiplayerGate(request, response, next) {
  try {
    const simulationId = Number(request.params.simulationId);
    if (!Number.isInteger(simulationId) || simulationId <= 0) return next();
    const mode = await resolveMode(simulationId);
    if (mode !== 'multiplayer') return next();
    const player = await resolvePlayer(simulationId, request);
    request.multiplayer = { simulationId, player, playerId: player?.id ?? null };
    const isWrite = request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS';
    const release = isWrite ? await acquireWriteLock() : null;
    if (release) holdLockUntilResponse(response, release);
    const denial = await authorizeMultiplayerRequest({
      method: request.method,
      path: request.path,
      simulationId,
      playerId: request.multiplayer.playerId,
      body: request.body
    });
    if (denial) {
      response.status(403).json({ message: denial });
      return undefined;
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

function forgetSimulationMode(simulationId) {
  modeCache.delete(Number(simulationId));
}

export { forgetSimulationMode, multiplayerGate };
