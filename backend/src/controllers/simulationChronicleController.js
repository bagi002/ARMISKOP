import {
  getChronicleEdition,
  getLatestChronicleEdition,
  listChronicleEditionRecords
} from '../services/chronicle/simulationChronicleService.js';
import { WarError } from '../services/warErrors.js';

function respond(handler) {
  return async (request, response) => {
    try {
      response.json({ data: await handler(request.params, request.query) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const listChronicle = respond(({ simulationId }, query) => listChronicleEditionRecords(simulationId, query));
const getLatestChronicle = respond(({ simulationId }) => getLatestChronicleEdition(simulationId));
const getChronicleByTurn = respond(({ simulationId, turnNumber }) => getChronicleEdition(simulationId, turnNumber));

export { getChronicleByTurn, getLatestChronicle, listChronicle };
