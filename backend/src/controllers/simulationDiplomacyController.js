import { answerDiplomacyOffer, cancelDiplomacyTreaty, createDiplomacyOffer } from '../services/diplomacy/diplomacyOfferService.js';
import { getDiplomacyOverviewRecord, getStateRelationsRecord } from '../services/diplomacy/diplomacyReadService.js';
import { getStateComparisonRecord } from '../services/diplomacy/stateComparisonService.js';
import { getStateThreatsRecord } from '../services/diplomacy/threatService.js';
import { answerUnificationOffer, createUnificationOffer } from '../services/diplomacy/unificationService.js';
import { returnInvalidDeploymentsSafely } from '../services/alliedDeployment/deploymentReturnService.js';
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

const getDiplomacy = respond((request) => getDiplomacyOverviewRecord(request.params.simulationId, {
  publicOnly: request.query.view === 'public'
}));
const getStateRelations = respond((request) => getStateRelationsRecord(
  request.params.simulationId,
  request.params.stateId,
  { player: request.multiplayer?.player }
));
// Samo javni podaci obje drzave, pa ga cita svaki ucesnik partije (REQ-SW-1391).
const getStateComparison = respond((request) => getStateComparisonRecord(
  request.params.simulationId, request.params.stateId, request.params.otherStateId
));
// Odnosi, javna snaga i važeći sporazumi u miru (REQ-SW-1441).
const getStateThreats = respond((request) => getStateThreatsRecord(request.params.simulationId, request.params.stateId));
const postOffer = respond(async (request) => {
  await createDiplomacyOffer(request.params.simulationId, request.body);
  return overview(request);
});
const answerOffer = (answer) => respond(async (request) => {
  await answerDiplomacyOffer(request.params.simulationId, request.params.offerId, answer);
  // Prihvacen ultimatum moze prekinuti savez (REQ-SW-940).
  await returnInvalidDeploymentsSafely(request.params.simulationId);
  return overview(request);
});
const postTreatyCancel = respond(async (request) => {
  await cancelDiplomacyTreaty(request.params.simulationId, request.params.treatyId, request.body);
  return overview(request);
});

// Ujedinjenje (REQ-SW-643).
const postUnification = respond(async (request) => {
  await createUnificationOffer(request.params.simulationId, request.body);
  return overview(request);
});
const answerUnification = (answer) => respond(async (request) => {
  await answerUnificationOffer(request.params.simulationId, request.params.unificationId, answer);
  await returnInvalidDeploymentsSafely(request.params.simulationId);
  return overview(request);
});

export { answerOffer, answerUnification, getDiplomacy, getStateComparison, getStateRelations, getStateThreats, postOffer, postTreatyCancel, postUnification };
