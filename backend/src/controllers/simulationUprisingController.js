import { getUprisingOptionsRecord, launchUprisingRecord } from '../services/simulationUprisingService.js';
import { WarError } from '../services/warErrors.js';

function respond(handler, successStatus = 200) {
  return async (request, response) => {
    try {
      response.status(successStatus).json({ data: await handler(request.params, request.body) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const getStateUprising = respond(({ simulationId, stateId }) => getUprisingOptionsRecord(simulationId, stateId));
const launchStateUprising = respond(({ simulationId, stateId }, body) => launchUprisingRecord(simulationId, stateId, body), 201);

export { getStateUprising, launchStateUprising };
