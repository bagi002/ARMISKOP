import { getGuerrillaRecord, setGuerrillaRecord } from '../services/exile/guerrillaService.js';
import { WarError } from '../services/warErrors.js';

// Gerila vlade u egzilu (REQ-SW-698).
function respond(handler) {
  return async (request, response) => {
    try {
      const { simulationId, stateId } = request.params;
      response.json({ data: await handler(simulationId, stateId, request.body) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const getStateGuerrilla = respond(getGuerrillaRecord);
const postStateGuerrilla = respond(setGuerrillaRecord);

export { getStateGuerrilla, postStateGuerrilla };
