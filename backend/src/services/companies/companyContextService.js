import { COMPANY_CATEGORIES } from '../../companies/companyConstants.js';
import { listDemandSignals } from '../../repositories/simulationCompanyDemandRepository.js';
import { resolvePriceLimits } from '../../companies/marketPricePolicy.js';
import { listCompanies, sumLedgerByTurn } from '../../repositories/simulationCompanyRepository.js';
import { listLines, listOpenOrders, listProjects } from '../../repositories/simulationCompanyAssetRepository.js';
import { listLots } from '../../repositories/simulationCompanyInventoryRepository.js';
import { getMarketPolicy, listEvents } from '../../repositories/simulationCompanyMarketRepository.js';
import { listParameters } from '../../repositories/simulationCompanyParameterRepository.js';
import { listCompetencies, listProducts } from '../../repositories/simulationCompanyProductRepository.js';
import { listContracts, listDeliveredBatches } from '../../repositories/simulationProcurementContractRepository.js';
import { attachCompanyFinance } from './companyFinanceViews.js';
import { buildProductViews } from './companyProductViews.js';
import { buildMarketSignals, loadBuyerStates, loadIncomeTrend, loadTimeline } from './marketIntelService.js';
import { buildMarketStats } from './marketStatsBuilder.js';

// Jedan snimak industrije za UI, obracun poteza, pregovore i sjednicu uprave (isti presek za sve firme).
const ACTIVE_CONTRACT_STATUSES = ['active', 'paused_payment', 'paused_delivery'];

async function loadLedgerByCompany(companies, turn) {
  const map = new Map();
  for (const company of companies) {
    map.set(company.id, await sumLedgerByTurn(company.id, turn - 8, turn));
  }
  return map;
}

async function loadParametersByCompany(companies) {
  const map = new Map();
  for (const company of companies) {
    map.set(company.id, await listParameters(company.id));
  }
  return map;
}

async function loadIndustryContext(simulationId) {
  const timeline = await loadTimeline(simulationId);
  const policy = await getMarketPolicy(simulationId);
  const companies = await listCompanies(simulationId);
  const buyers = await loadBuyerStates(simulationId);
  const signals = buildMarketSignals(buyers, await loadIncomeTrend(simulationId, timeline.turn), COMPANY_CATEGORIES);
  const base = {
    simulationId,
    timeline,
    policy,
    limits: resolvePriceLimits(policy),
    companies,
    buyers,
    products: await listProducts(simulationId),
    demandSignals: await listDemandSignals(simulationId, timeline.turn - 3),
    lines: await listLines(simulationId),
    lots: await listLots(simulationId),
    orders: await listOpenOrders(simulationId),
    projects: await listProjects(simulationId),
    competencies: await listCompetencies(companies.map((company) => company.id)),
    events: await listEvents(simulationId, { fromTurn: timeline.turn - 12 }),
    contracts: await listContracts(simulationId, { statuses: ACTIVE_CONTRACT_STATUSES }),
    deliveredBatches: await listDeliveredBatches(simulationId, timeline.turn - 12),
    parametersByCompany: await loadParametersByCompany(companies),
    ledgerByCompany: await loadLedgerByCompany(companies, timeline.turn)
  };
  const productViews = buildProductViews(base);
  const withViews = { ...base, productViews };
  const market = buildMarketStats(withViews, signals);
  const context = { ...withViews, market };
  return { ...context, companies: attachCompanyFinance(companies, context) };
}

function findCompanyInContext(context, companyId) {
  return context.companies.find((company) => company.id === Number(companyId)) ?? null;
}

export { ACTIVE_CONTRACT_STATUSES, findCompanyInContext, loadIndustryContext };
