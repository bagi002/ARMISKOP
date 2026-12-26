import { resolveBuyerClass, resolveCoverage, resolveGuaranteedProbability, resolvePaymentProbability } from '../../companies/buyerRiskPolicy.js';
import { listCompanies, listLedger, sumLedgerByTurn } from '../../repositories/simulationCompanyRepository.js';
import { listAnnouncements, listBuyerRatings } from '../../repositories/simulationCompanyMarketRepository.js';
import { listDecisions, listExperiments } from '../../repositories/simulationCompanyMemoryRepository.js';
import { listParameterChanges } from '../../repositories/simulationCompanyParameterRepository.js';
import { listContracts } from '../../repositories/simulationProcurementContractRepository.js';
import { listNegotiations } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { buildAgentSnapshot } from './companyAgentSnapshot.js';
import { describeModels, describeProjects } from './companyDevelopmentView.js';
import { buildMissionProfile } from './companyMissionView.js';
import { findCompanyInContext, loadIndustryContext } from './companyContextService.js';
import { ensureSimulationCompanies } from './companySeedService.js';
import { sanitizeNegotiationsForViewer } from './negotiationVisibility.js';

// Pregled industrije i kartica kompanije (REQ-SW-172).
function publicCompany(company, context) {
  const categories = Object.fromEntries(Object.entries(context.market.categories).map(([category, stats]) => [category, stats.shares[company.id] ?? 0]));
  const mission = buildMissionProfile(company);
  return {
    id: company.id, code: company.code, name: company.name, style: company.style, missionTitle: company.missionTitle,
    primaryCategory: mission.primaryCategory, secondaryCategory: mission.secondaryCategory, tertiaryCategory: mission.tertiaryCategory, weakestGoal: mission.weakestGoal,
    goals: company.goals, status: company.status, cash: company.cash, creditDrawn: company.creditDrawn, dueDebt: company.dueDebt,
    finance: {
      freeCash: company.finance.freeCash, developmentFund: company.finance.developmentFund, creditLimit: company.finance.creditLimit,
      revenue4: company.finance.revenue4, operatingProfit4: company.finance.operatingProfit4, fixedCostsPerTurn: company.finance.fixedCosts.total,
      contractReserve: company.finance.contractReserve, targetLiquidity: company.finance.targetLiquidity
    },
    kpis: company.kpis,
    goalScore: company.goalScore,
    onTimeRate: company.finance.metrics.onTimeRate,
    shares: categories,
    techLevels: Object.fromEntries(context.competencies.filter((entry) => entry.companyId === company.id).map((entry) => [entry.category, entry.techLevel])),
    productCount: context.productViews.filter((product) => product.companyId === company.id && product.phase !== 'archived').length,
    capacityPoints: context.lines.filter((line) => line.companyId === company.id && line.state !== 'sold').reduce((sum, line) => sum + line.capacityPoints, 0)
  };
}

async function loadContextFor(simulationIdValue, options = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  await ensureSimulationCompanies(simulationId);
  return loadIndustryContext(simulationId, options);
}

async function getIndustryOverview(simulationIdValue) {
  const context = await loadContextFor(simulationIdValue);
  const companies = [];
  for (const company of context.companies) {
    const [latest] = (await listDecisions(company.id, { limit: 20 })).filter((decision) => decision.actionType === 'BOARD_SUMMARY');
    companies.push({ ...publicCompany(company, context), focus: latest?.reason ?? '' });
  }
  return { timeline: context.timeline, policy: context.policy, companies, categories: context.market.categories, signals: context.market.signals };
}

function buildBuyerViews(context, company, ratings) {
  return context.buyers.filter((buyer) => !buyer.isConfederation).map((buyer) => {
    const rating = ratings.find((entry) => entry.stateId === buyer.id);
    const probability = rating ? resolveGuaranteedProbability(buyer, resolvePaymentProbability(rating)) : null;
    const obligations = context.contracts.filter((contract) => contract.companyId === company.id && contract.stateId === buyer.id)
      .reduce((sum, contract) => sum + Math.max(0, contract.totalValue - contract.paidTotal), 0);
    return {
      stateId: buyer.id, name: buyer.name, budget: buyer.budget, income: buyer.income, atWar: buyer.atWar, marketBan: buyer.marketBan,
      paymentProbability: probability, rating,
      buyerClass: probability === null ? null : resolveBuyerClass(probability, resolveCoverage(obligations, buyer.budget, buyer.income), 0, { guaranteed: buyer.isUnEntity })
    };
  });
}

async function getCompanyDetail(simulationIdValue, companyIdValue, options = {}) {
  const context = await loadContextFor(simulationIdValue);
  const company = findCompanyInContext(context, parsePositiveInteger(companyIdValue, 'ID kompanije'));
  if (!company) throw notFoundError('Kompanija nije pronađena.', 'company_not_found');
  const snapshot = await buildAgentSnapshot(context, company);
  const owned = context.productViews.filter((product) => product.companyId === company.id);
  const archived = owned.filter((product) => product.phase === 'archived');

  return {
    timeline: context.timeline,
    policy: context.policy,
    company: publicCompany(company, context),
    mission: buildMissionProfile(company),
    products: describeModels([...snapshot.products, ...archived], owned),
    lines: context.lines.filter((line) => line.companyId === company.id),
    projects: describeProjects(context.projects.filter((project) => project.companyId === company.id), owned),
    competencies: snapshot.competencies,
    orders: context.orders.filter((order) => order.companyId === company.id),
    contracts: await listContracts(context.simulationId, { companyId: company.id }),
    negotiations: sanitizeNegotiationsForViewer(await listNegotiations(context.simulationId, { companyId: company.id, limit: 40 }), options.player),
    buyers: buildBuyerViews(context, company, await listBuyerRatings(company.id)),
    ledger: await listLedger(company.id, { limit: 150 }),
    cashflow: await sumLedgerByTurn(company.id, context.timeline.turn - 12, context.timeline.turn),
    parameters: context.parametersByCompany.get(company.id) ?? [],
    parameterChanges: await listParameterChanges(company.id, 40),
    experiments: await listExperiments(company.id, 20),
    decisions: await listDecisions(company.id, { limit: 80 }),
    announcements: (await listAnnouncements(context.simulationId, 60)).filter((entry) => entry.companyId === company.id),
    marketCategories: context.market.categories
  };
}

async function listCompanyOptions(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  await ensureSimulationCompanies(simulationId);
  return (await listCompanies(simulationId)).map((company) => ({ id: company.id, code: company.code, name: company.name, status: company.status }));
}

export { getCompanyDetail, getIndustryOverview, listCompanyOptions, loadContextFor, publicCompany };
