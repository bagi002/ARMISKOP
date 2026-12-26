import { Router } from 'express';
import { getMarketPolicy, updateMarketPolicy } from '../controllers/simulationCompanyController.js';
import {
  allocate,
  annex,
  cancelContract,
  cancelNegotiation,
  counterNegotiation,
  createNegotiation,
  getContract,
  getNegotiation,
  getOffers,
  getOverview,
  listContracts,
  listNegotiations,
  prepay,
  signNegotiation
} from '../controllers/simulationProcurementController.js';
import { allocateTenderRequest, awardTenderBid, cancelTenderRequest, createTenderRequest, getTenderDetails, listTenderLimits, listTenders } from '../controllers/simulationTenderController.js';

// /api/simulations/:simulationId/{market,negotiations,contracts,tenders} (REQ-SW-160..164, REQ-SW-171, REQ-SW-205, REQ-SW-287..289).
const procurementRoutes = Router({ mergeParams: true });

procurementRoutes.get('/market/offers', getOffers);
procurementRoutes.get('/market/overview', getOverview);
procurementRoutes.get('/market/policy', getMarketPolicy);
procurementRoutes.put('/market/policy', updateMarketPolicy);
procurementRoutes.get('/negotiations', listNegotiations);
procurementRoutes.post('/negotiations', createNegotiation);
procurementRoutes.get('/negotiations/:negotiationId', getNegotiation);
procurementRoutes.post('/negotiations/:negotiationId/counter', counterNegotiation);
procurementRoutes.post('/negotiations/:negotiationId/sign', signNegotiation);
procurementRoutes.post('/negotiations/:negotiationId/cancel', cancelNegotiation);
procurementRoutes.get('/contracts', listContracts);
procurementRoutes.get('/contracts/:contractId', getContract);
procurementRoutes.post('/contracts/:contractId/prepay', prepay);
procurementRoutes.post('/contracts/:contractId/annex', annex);
procurementRoutes.post('/contracts/:contractId/cancel', cancelContract);
procurementRoutes.post('/contracts/:contractId/allocation', allocate);
procurementRoutes.get('/tenders', listTenders);
procurementRoutes.post('/tenders', createTenderRequest);
procurementRoutes.get('/tenders/limits', listTenderLimits);
procurementRoutes.get('/tenders/:tenderId', getTenderDetails);
procurementRoutes.post('/tenders/:tenderId/award', awardTenderBid);
procurementRoutes.post('/tenders/:tenderId/cancel', cancelTenderRequest);
procurementRoutes.post('/tenders/:tenderId/allocation', allocateTenderRequest);

export default procurementRoutes;
