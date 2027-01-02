import { buildScienceCenter, investScienceCenter, updateScienceCenter } from '../services/science/scienceCenterActionService.js';
import { getStateScienceRecord } from '../services/science/stateScienceService.js';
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

const createScienceCenter = respond(
  ({ simulationId, cityId, universityId }, body) => buildScienceCenter(simulationId, cityId, universityId, body), 201
);
const investInScienceCenter = respond(
  ({ simulationId, cityId, centerId }, body) => investScienceCenter(simulationId, cityId, centerId, body)
);
const patchScienceCenter = respond(
  ({ simulationId, cityId, centerId }, body) => updateScienceCenter(simulationId, cityId, centerId, body)
);
const getStateScience = respond(({ simulationId, stateId }) => getStateScienceRecord(simulationId, stateId));

export { createScienceCenter, getStateScience, investInScienceCenter, patchScienceCenter };
