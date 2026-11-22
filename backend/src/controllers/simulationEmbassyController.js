import { investEmbassy, recallDiplomat, sendDiplomat } from '../services/embassy/embassyActionService.js';
import { getEmbassyRecord } from '../services/embassy/embassyReadService.js';
import { WarError } from '../services/warErrors.js';

function respond(handler) {
  return async (request, response) => {
    try {
      const { simulationId, stateId, hostId } = request.params;
      response.status(200).json({ data: await handler(simulationId, stateId, hostId, request.body) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const getEmbassy = respond(getEmbassyRecord);
const postEmbassyInvestment = respond(investEmbassy);
const postDiplomat = respond(sendDiplomat);
const postDiplomatRecall = respond(recallDiplomat);

export { getEmbassy, postDiplomat, postDiplomatRecall, postEmbassyInvestment };
