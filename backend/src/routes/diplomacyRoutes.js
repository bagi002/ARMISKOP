import { Router } from 'express';
import {
  answerOffer,
  answerUnification,
  getDiplomacy,
  getStateComparison,
  getStateRelations,
  getStateThreats,
  postOffer,
  postTreatyCancel,
  postUnification
} from '../controllers/simulationDiplomacyController.js';

// Diplomatija (REQ-SW-370): montira se pod /simulations/:simulationId.
const diplomacyRoutes = Router({ mergeParams: true });

diplomacyRoutes.get('/diplomacy', getDiplomacy);
diplomacyRoutes.get('/diplomacy/states/:stateId', getStateRelations);
diplomacyRoutes.get('/diplomacy/states/:stateId/threats', getStateThreats);
diplomacyRoutes.get('/diplomacy/states/:stateId/compare/:otherStateId', getStateComparison);
diplomacyRoutes.post('/diplomacy/offers', postOffer);
diplomacyRoutes.post('/diplomacy/offers/:offerId/accept', answerOffer('accept'));
diplomacyRoutes.post('/diplomacy/offers/:offerId/reject', answerOffer('reject'));
diplomacyRoutes.post('/diplomacy/offers/:offerId/withdraw', answerOffer('withdraw'));
diplomacyRoutes.post('/diplomacy/unifications', postUnification);
diplomacyRoutes.post('/diplomacy/unifications/:unificationId/accept', answerUnification('accept'));
diplomacyRoutes.post('/diplomacy/unifications/:unificationId/reject', answerUnification('reject'));
diplomacyRoutes.post('/diplomacy/unifications/:unificationId/withdraw', answerUnification('withdraw'));
diplomacyRoutes.post('/diplomacy/treaties/:treatyId/cancel', postTreatyCancel);

export default diplomacyRoutes;
