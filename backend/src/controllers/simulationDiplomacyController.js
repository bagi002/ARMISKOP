import { answerDiplomacyOffer, cancelDiplomacyTreaty, createDiplomacyOffer } from '../services/diplomacy/diplomacyOfferService.js';
import { getDiplomacyOverviewRecord, getStateRelationsRecord } from '../services/diplomacy/diplomacyReadService.js';
import { WarError } from '../services/warErrors.js';

// Diplomatija (REQ-SW-370): izmjene vracaju osvjezen pregled.
function respond(handler) {
  return async (request, response) => {
    try {
      response.json({ data: await handler(request) });
    } catch (error) {
      if (error instanceof WarError) {
        response.status(error.statusCode).json({ message: error.message, code: error.code });
        return;
      }
      response.status(400).json({ message: error.message });
    }
  };
}

const overview = (request) => getDiplomacyOverviewRecord(request.params.simulationId);

const getDiplomacy = respond(overview);
const getStateRelations = respond((request) => getStateRelationsRecord(request.params.simulationId, request.params.stateId));
const postOffer = respond(async (request) => {
  await createDiplomacyOffer(request.params.simulationId, request.body);
  return overview(request);
});
const answerOffer = (answer) => respond(async (request) => {
  await answerDiplomacyOffer(request.params.simulationId, request.params.offerId, answer);
  return overview(request);
});
const postTreatyCancel = respond(async (request) => {
  await cancelDiplomacyTreaty(request.params.simulationId, request.params.treatyId, request.body);
  return overview(request);
});

export { answerOffer, getDiplomacy, getStateRelations, postOffer, postTreatyCancel };
