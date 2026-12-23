import { allocateContract } from '../services/companies/contractAllocationService.js';
import { annexContract, cancelContractRemainder, getSimulationContract, listSimulationContracts, prepayContract } from '../services/companies/contractService.js';
import { getMarketOffers, getMarketOverview } from '../services/companies/marketOfferReadService.js';
import { counterContractOffer } from '../services/companies/procurementCounterService.js';
import {
  cancelContractNegotiation,
  getContractNegotiation,
  listContractNegotiations,
  requestContractOffer
} from '../services/companies/procurementService.js';
import { signContractOffer } from '../services/companies/procurementSignService.js';
import { respond, viewerOf } from './companyControllerShared.js';

// Market, pregovori, ugovori i raspored posle potpisa (REQ-SW-160..164, REQ-SW-171, REQ-SW-205).
const getOffers = respond(({ simulationId }, _body, query) => getMarketOffers(simulationId, query));
const getOverview = respond(({ simulationId }, _body, query) => getMarketOverview(simulationId, query));
const listNegotiations = respond(({ simulationId }, _body, query, request) => listContractNegotiations(simulationId, query, viewerOf(request)));
const getNegotiation = respond(({ simulationId, negotiationId }, _body, _query, request) => getContractNegotiation(simulationId, negotiationId, viewerOf(request)));
const createNegotiation = respond(({ simulationId }, body, _query, request) => requestContractOffer(simulationId, body, viewerOf(request)), 201);
const counterNegotiation = respond(({ simulationId, negotiationId }, body, _query, request) => counterContractOffer(simulationId, negotiationId, body, viewerOf(request)));
const signNegotiation = respond(({ simulationId, negotiationId }, body) => signContractOffer(simulationId, negotiationId, body));
const cancelNegotiation = respond(({ simulationId, negotiationId }, _body, _query, request) => cancelContractNegotiation(simulationId, negotiationId, viewerOf(request)));
const listContracts = respond(({ simulationId }, _body, query) => listSimulationContracts(simulationId, query));
const getContract = respond(({ simulationId, contractId }) => getSimulationContract(simulationId, contractId));
const prepay = respond(({ simulationId, contractId }, body) => prepayContract(simulationId, contractId, body));
const annex = respond(({ simulationId, contractId }, body) => annexContract(simulationId, contractId, body));
const cancelContract = respond(({ simulationId, contractId }) => cancelContractRemainder(simulationId, contractId));
const allocate = respond(({ simulationId, contractId }, body) => allocateContract(simulationId, contractId, body));

export {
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
};
