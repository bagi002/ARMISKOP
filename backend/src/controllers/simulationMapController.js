import { runExclusive } from '../middleware/writeMutex.js';
import { createSimulationMapRecord, getSimulationMapRecord } from '../services/simulationMapService.js';
import { WarError } from '../services/warErrors.js';

function sendMapError(response, error) {
  if (error instanceof WarError) {
    response.status(error.statusCode).json({ message: error.message, code: error.code });
    return;
  }

  response.status(400).json({ message: error.message });
}

// Citanje mape upisuje pozicije jedinica i sinhronizuje gradove, pa ceka izmene drugih zahtjeva (REQ-SW-456).
async function getSimulationMap(request, response) {
  try {
    response.status(200).json({ data: await runExclusive(() => getSimulationMapRecord(request.params.simulationId, { playerId: request.multiplayer?.playerId ?? null })) });
  } catch (error) {
    sendMapError(response, error);
  }
}

async function createSimulationMap(request, response) {
  try {
    response.status(201).json({ data: await createSimulationMapRecord(request.params.simulationId, request.body) });
  } catch (error) {
    sendMapError(response, error);
  }
}

export { createSimulationMap, getSimulationMap };
