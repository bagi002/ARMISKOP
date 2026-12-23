import {
  getChronicleEdition,
  getLatestChronicleEdition,
  listChronicleEditionRecords
} from '../services/chronicle/simulationChronicleService.js';
import { getStateMilestones } from '../services/chronicle/stateMilestonesService.js';
import { WarError } from '../services/warErrors.js';

function respond(handler) {
  return async (request, response) => {
    try {
      response.json({ data: await handler(request.params, request.query, { playerId: request.multiplayer?.playerId ?? null }) });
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
const listStateMilestones = respond(({ simulationId, stateId }, _query, viewer) => getStateMilestones(simulationId, stateId, viewer));

export { getChronicleByTurn, getLatestChronicle, listChronicle, listStateMilestones };
