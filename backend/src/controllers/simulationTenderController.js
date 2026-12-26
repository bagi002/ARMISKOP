import { awardTender, cancelTender, createTender, getTender, listSimulationTenders } from '../services/companies/tenderService.js';
import { allocateTender } from '../services/companies/tenderAllocationService.js';
import { getTenderLimits } from '../services/companies/tenderLimitsService.js';
import { respond } from './companyControllerShared.js';

// Tenderi drzave (REQ-SW-287..289).
const listTenders = respond(({ simulationId }, _body, query) => listSimulationTenders(simulationId, query));
const listTenderLimits = respond(({ simulationId }) => getTenderLimits(simulationId));
const getTenderDetails = respond(({ simulationId, tenderId }) => getTender(simulationId, tenderId));
const createTenderRequest = respond(({ simulationId }, body) => createTender(simulationId, body), 201);
const awardTenderBid = respond(({ simulationId, tenderId }, body) => awardTender(simulationId, tenderId, body));
const cancelTenderRequest = respond(({ simulationId, tenderId }) => cancelTender(simulationId, tenderId));
const allocateTenderRequest = respond(({ simulationId, tenderId }, body) => allocateTender(simulationId, tenderId, body));

export { allocateTenderRequest, awardTenderBid, cancelTenderRequest, createTenderRequest, getTenderDetails, listTenderLimits, listTenders };
