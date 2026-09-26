import {
  executeSimulationNextTurnRecord,
  getNextTurnBattlePreviewRecord
} from '../services/simulationNextTurnService.js';
import { WarError } from '../services/warErrors.js';

function sendNextTurnError(response, error) {
  if (error instanceof WarError) {
    response.status(error.statusCode).json({ message: error.message, code: error.code });
    return;
  }

  response.status(error.message === 'Simulacija nije pronadjena.' ? 404 : 400).json({ message: error.message });
}

async function getNextTurnBattlePreview(request, response) {
  try {
    response.status(200).json({ data: await getNextTurnBattlePreviewRecord(request.params.simulationId) });
  } catch (error) {
    sendNextTurnError(response, error);
  }
}

async function executeNextTurn(request, response) {
  try {
    const simulation = await executeSimulationNextTurnRecord(request.params.simulationId, request.body);
    response.status(200).json({ data: simulation });
  } catch (error) {
    sendNextTurnError(response, error);
  }
}

export { executeNextTurn, getNextTurnBattlePreview };
