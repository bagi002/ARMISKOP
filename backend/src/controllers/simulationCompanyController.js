import { getCompanyDetail, getIndustryOverview } from '../services/companies/companyReadService.js';
import {
  createCompanyProduct,
  editAgentParameter,
  editCompany,
  editSimulationMarketPolicy,
  getSimulationMarketPolicy
} from '../services/companies/companyEditService.js';
import { respond, viewerOf } from './companyControllerShared.js';

// Kompanije i GM uredjivanje (REQ-SW-172, REQ-SW-173).
const getIndustry = respond(({ simulationId }) => getIndustryOverview(simulationId));
const getCompany = respond(({ simulationId, companyId }, _body, _query, request) => getCompanyDetail(simulationId, companyId, viewerOf(request)));
const updateCompanyIdentity = respond(({ simulationId, companyId }, body) => editCompany(simulationId, companyId, 'identity', body));
const updateCompanyGoals = respond(({ simulationId, companyId }, body) => editCompany(simulationId, companyId, 'goals', body));
const interveneCompanyCash = respond(({ simulationId, companyId }, body) => editCompany(simulationId, companyId, 'cash', body));
const adjustCompanyStock = respond(({ simulationId, companyId }, body) => editCompany(simulationId, companyId, 'stock', body));
const updateCompanyParameter = respond(({ simulationId, companyId, paramKey }, body) => editAgentParameter(simulationId, companyId, paramKey, body));
const addCompanyProduct = respond(({ simulationId, companyId }, body) => createCompanyProduct(simulationId, companyId, body), 201);
const getMarketPolicy = respond(({ simulationId }) => getSimulationMarketPolicy(simulationId));
const updateMarketPolicy = respond(({ simulationId }, body) => editSimulationMarketPolicy(simulationId, body));

export {
  addCompanyProduct,
  adjustCompanyStock,
  getCompany,
  getIndustry,
  getMarketPolicy,
  interveneCompanyCash,
  updateCompanyGoals,
  updateCompanyIdentity,
  updateCompanyParameter,
  updateMarketPolicy
};
