import { computeGoalScore, computeKpis } from '../../companies/agent/agentGoals.js';
import { parameterMap } from '../../companies/agentParameterCatalog.js';
import {
  resolveCreditLimit,
  resolveDevelopmentFund,
  resolveFreeCash,
  resolveInterest,
  resolveTargetLiquidity
} from '../../companies/companyFinancePolicy.js';
import { resolveLineMaintenance, resolveStorageCost, resolveSupportCost } from '../../companies/productCostPolicy.js';

// Finansije i KPI kompanije (REQ-SW-159, REQ-SW-170).
const FIXED_TYPES = new Set(['maintenance', 'storage', 'support', 'interest']);
// Obracunska dobit: prihod - nabavna vrednost isporucene robe - troskovi perioda (proizvodnja na zalihu nije rashod).
const PERIOD_COST_TYPES = new Set(['setup', 'maintenance', 'storage', 'support', 'interest', 'penalty', 'overdue_costs']);

function resolveFixedCostsPerTurn(company, context) {
  const lines = context.lines.filter((line) => line.companyId === company.id);
  const lots = context.lots.filter((lot) => lot.companyId === company.id);
  const products = context.productViews.filter((product) => product.companyId === company.id && product.phase !== 'archived');
  const maintenance = lines.reduce((sum, line) => sum + resolveLineMaintenance(line), 0);
  const storage = lots.reduce((sum, lot) => sum + resolveStorageCost(lot.unitCost, lot.quantityFree + lot.quantityReserved), 0);
  const lineInvestment = (category) => lines.filter((line) => line.category === category && line.state !== 'sold').reduce((sum, line) => sum + line.investmentValue, 0);
  const support = products.reduce((sum, product) => sum + resolveSupportCost(product.category,
    product.productionStatus === 'stopped' || product.phase === 'clearance' || product.dormant ? 'stock' : 'production', lineInvestment(product.category)), 0);
  return { maintenance, storage, support, interest: resolveInterest(company.creditDrawn), total: maintenance + storage + support + resolveInterest(company.creditDrawn) };
}

function sumLedger(entries, fromTurn, toTurn, predicate) {
  return entries.filter((entry) => entry.turn >= fromTurn && entry.turn <= toTurn && predicate(entry.entryType))
    .reduce((sum, entry) => sum + entry.total, 0);
}

// Prihod je vrednost predate robe; uplate kupca su novac firme, ali ne i zaradjen prihod.
function resolveDeliveredRevenue(company, context, fromTurn, toTurn) {
  return context.deliveredBatches.filter((batch) => batch.companyId === company.id && batch.deliveredTurn >= fromTurn && batch.deliveredTurn <= toTurn)
    .reduce((sum, batch) => sum + batch.value, 0);
}

function resolveOnTimeRate(company, context) {
  const delivered = context.deliveredBatches.filter((batch) => batch.companyId === company.id && batch.deliveredTurn > context.timeline.turn - 12);
  if (delivered.length === 0) return 1;
  return delivered.filter((batch) => batch.lateTurns === 0).length / delivered.length;
}

function resolveTechRelative(company, context) {
  const own = context.competencies.filter((entry) => entry.companyId === company.id && entry.techLevel > 0);
  if (own.length === 0) return 0.5;
  const ratios = own.map((entry) => {
    const best = Math.max(...context.competencies.filter((other) => other.category === entry.category).map((other) => other.techLevel));
    return best > 0 ? entry.techLevel / best : 1;
  });
  return ratios.reduce((sum, value) => sum + value, 0) / ratios.length;
}

function buildCompanyFinance(company, context) {
  const turn = context.timeline.turn;
  const parameters = parameterMap(context.parametersByCompany.get(company.id));
  const ledger = context.ledgerByCompany.get(company.id) ?? [];
  const fixed = resolveFixedCostsPerTurn(company, context);
  const openOrders = context.orders.filter((order) => order.companyId === company.id && order.contractBatchId);
  const contractReserve = openOrders.filter((order) => Number(order.dueTurn ?? turn + 1) <= turn + 2)
    .reduce((sum, order) => sum + order.remaining * order.unitCost, 0);
  const contracts = context.contracts.filter((contract) => contract.companyId === company.id);
  const unpaidContractValue = contracts.reduce((sum, contract) => sum + Math.max(0, contract.totalValue - contract.paidTotal), 0);
  const freeStockCost = context.productViews.filter((product) => product.companyId === company.id).reduce((sum, product) => sum + product.stockCost, 0);
  const averageFixedCosts = Math.max(fixed.total, sumLedger(ledger, turn - 3, turn, (type) => FIXED_TYPES.has(type)) / -4);
  const companyProducts = context.productViews.filter((product) => product.companyId === company.id && product.canProduce);
  const workingCapital = context.orders.filter((order) => order.companyId === company.id && !order.contractBatchId)
    .reduce((sum, order) => sum + order.remaining * order.unitCost, 0)
    + companyProducts.reduce((sum, product) => sum + product.forecast * product.unitCost, 0);
  const targetLiquidity = resolveTargetLiquidity({ reserveTurns: parameters.liquidityReserveTurns, averageFixedCosts, contractReserve: contractReserve + workingCapital, approvedInvestments: 0 });
  const freeCash = resolveFreeCash({ cash: company.cash, dueDebt: company.dueDebt, contractReserve, operatingReserve: fixed.total, approvedUnpaid: 0 });
  const revenue4 = resolveDeliveredRevenue(company, context, turn - 3, turn);
  const revenuePrev4 = resolveDeliveredRevenue(company, context, turn - 7, turn - 4);
  const costOfSales4 = context.deliveredBatches.filter((batch) => batch.companyId === company.id && batch.deliveredTurn > turn - 4)
    .reduce((sum, batch) => sum + batch.cost, 0);
  const operatingProfit4 = revenue4 - costOfSales4 + sumLedger(ledger, turn - 3, turn, (type) => PERIOD_COST_TYPES.has(type));

  return {
    parameters,
    fixedCosts: fixed,
    operatingReserve: fixed.total,
    contractReserve,
    freeCash,
    targetLiquidity,
    developmentFund: resolveDevelopmentFund({ cash: company.cash - company.dueDebt, targetLiquidity }),
    creditLimit: resolveCreditLimit({ unpaidContractValue, freeStockCost, enabled: context.policy.creditEnabled }),
    unpaidContractValue,
    workingCapital,
    freeStockCost,
    revenue4,
    revenuePrev4,
    costOfSales4,
    operatingProfit4,
    metrics: {
      revenue4, revenuePrev4, operatingProfit4, cash: company.cash, creditDrawn: company.creditDrawn, targetLiquidity,
      onTimeRate: resolveOnTimeRate(company, context), faultCancellations: 0,
      averageShare: context.market.companyShares.get(company.id) ?? 0,
      newProductSalesShare: context.market.newProductShare.get(company.id) ?? 0,
      techRelative: resolveTechRelative(company, context)
    }
  };
}

function attachCompanyFinance(companies, context) {
  return companies.map((company) => {
    const finance = buildCompanyFinance(company, context);
    const kpis = computeKpis(finance.metrics);
    return { ...company, finance, kpis, goalScore: computeGoalScore(kpis, company.goals) };
  });
}

export { attachCompanyFinance, resolveFixedCostsPerTurn };
