import { changeDissolutionRecord, getDissolutionRecord } from '../services/confederation/dissolutionNegotiationService.js';
import { parsePositiveInteger } from '../services/simulationWarValidation.js';

function respond(handler) {
  return async (request, response) => {
    try {
      const simulationId = parsePositiveInteger(request.params.simulationId, 'Simulacija');
      const stateId = parsePositiveInteger(request.params.stateId, 'Država');
      response.json({ data: await handler(simulationId, stateId, request.body) });
    } catch (error) {
      response.status(error.statusCode ?? 500).json({ message: error.message, code: error.code });
    }
  };
}

const getDissolution = respond(getDissolutionRecord);
const postDissolution = respond(changeDissolutionRecord);
export { getDissolution, postDissolution };
