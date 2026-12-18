import { investForeignBirthShare } from '../services/kinSupport/foreignBirthShareService.js';
import { foundExileGovernment, fundExileGovernment, launchSponsoredUprising } from '../services/kinSupport/kinGovernmentService.js';
import { sendKinRequest } from '../services/kinSupport/kinRequestService.js';
import { getKinSupportRecord } from '../services/kinSupport/kinSupportReadService.js';
import { WarError } from '../services/warErrors.js';

function respond(handler, successStatus = 200) {
  return async (request, response) => {
    try {
      const { simulationId, stateId } = request.params;
      response.status(successStatus).json({ data: await handler(simulationId, stateId, request.body) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const getKinSupport = respond(getKinSupportRecord);
const postExileGovernment = respond(foundExileGovernment, 201);
const postExileFunds = respond(fundExileGovernment);
const postSponsoredUprising = respond(launchSponsoredUprising, 201);
const postForeignBirthShare = respond(investForeignBirthShare);
const postKinRequest = respond(sendKinRequest);

export { getKinSupport, postExileFunds, postExileGovernment, postForeignBirthShare, postKinRequest, postSponsoredUprising };
