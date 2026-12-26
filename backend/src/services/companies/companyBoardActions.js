import { run } from '../../config/database.js';
import { parameterMap } from '../../companies/agentParameterCatalog.js';
import { validateBoardDecision } from '../../companies/agent/agentActionValidator.js';
import { OFFER_VALIDITY_TURNS } from '../../companies/companyConstants.js';
import { describeAdjustment } from '../../companies/marketPricePolicy.js';
import { recordLedger } from '../../repositories/simulationCompanyRepository.js';
import { cancelStockOrders } from '../../repositories/simulationCompanyAssetRepository.js';
import { insertDecision } from '../../repositories/simulationCompanyMemoryRepository.js';
import { updateProduct } from '../../repositories/simulationCompanyProductRepository.js';
import { insertNegotiation } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { allocateResearch, enterCategory, startDevelopment, startExperiment, startLineInvestment } from './companyBoardProjects.js';
import { sellLine } from './companyLineSales.js';
import { buildContractOffer } from './procurementOfferService.js';

// Primena odobrenih odluka sjednice u transakciji firme (REQ-SW-165, REQ-SW-169); SAVEPOINT po akciji.
async function sendProactiveOffer(context, company, option, reason) {
  const product = context.productViews.find((entry) => entry.id === option.productId);
  const buyer = context.buyers.find((entry) => entry.id === option.stateId);
  const offer = await buildContractOffer({ context, company, product, buyer, quantity: option.quantity, desired: {} });
  if (offer.status !== 'offered') throw new Error(offer.message);
  await insertNegotiation({
    simulationId: context.simulationId, companyId: company.id, productId: product.id, stateId: buyer.id, quantity: option.quantity,
    desired: {}, status: 'offered', discount: offer.discount, variants: offer.variants, source: 'rules', origin: 'proactive',
    message: `${company.name} nudi ${buyer.name} ${option.quantity} x ${product.name}. ${reason || option.reason}`.slice(0, 800),
    createdTurn: context.timeline.turn, expiresTurn: context.timeline.turn + OFFER_VALIDITY_TURNS
  });
}

async function applyAction(context, company, option, action) {
  switch (option.type) {
    case 'SET_TARGET_ADJUSTMENT':
      return updateProduct(option.productId, { targetAdjustment: Number(action.value), adjustmentReason: Number(action.value) === option.recommended ? option.reason : describeAdjustment(Number(action.value), { agent: { value: Number(action.value), reason: 'odluka agenta' } }) });
    case 'STOP_NEW_PRODUCTION':
      await cancelStockOrders(option.productId);
      return updateProduct(option.productId, { productionStatus: 'stopped', phase: 'clearance', clearanceTurn: context.timeline.turn });
    case 'START_LINE_INVESTMENT':
      return startLineInvestment(context, company, option);
    case 'START_PRODUCT_DEVELOPMENT':
      return startDevelopment(context, company, option);
    case 'ENTER_CATEGORY':
      return enterCategory(context, company, option);
    case 'ALLOCATE_RESEARCH':
      return allocateResearch(context, company, option);
    case 'SELL_LINE':
      if (!(await sellLine(context, option.lineId))) return null;
      return recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'line_sale', amount: option.salvage, note: 'Prodaja konzervisane linije' });
    case 'SEND_PROACTIVE_OFFER':
      return sendProactiveOffer(context, company, option, action.reason);
    case 'START_POLICY_EXPERIMENT':
      return startExperiment(context, company, option, action.value, action.reason);
    default:
      throw new Error(`Nepoznata akcija ${option.type}.`);
  }
}

async function applyBoardDecision(context, entry) {
  const { company, snapshot, options, decision } = entry;
  const parameters = parameterMap(context.parametersByCompany.get(company.id));
  const turn = context.timeline.turn;
  const validated = validateBoardDecision(decision.output, options, {
    capitalBudget: Math.max(snapshot.finance.developmentFund, snapshot.finance.freeCash * parameters.investmentShare),
    researchBudget: snapshot.finance.developmentFund * parameters.researchShare,
    hasRunningExperiment: Boolean(snapshot.runningExperiment)
  });
  const log = (actionType, payload, reason, status, rejectionReason = null) => insertDecision({
    simulationId: context.simulationId, companyId: company.id, turn, source: decision.source, actionType, payload, reason, status, rejectionReason
  });

  if (decision.output?.summary) await log('BOARD_SUMMARY', {}, String(decision.output.summary).slice(0, 400), 'applied');
  for (const result of validated.results) {
    if (result.status !== 'approved') {
      await log(result.action?.type ?? 'UNKNOWN', { optionId: result.action?.optionId, value: result.action?.value }, result.action?.reason ?? '', 'rejected', result.reason);
      continue;
    }
    await run('SAVEPOINT board_action;');
    try {
      await applyAction(context, company, result.option, result.action);
      await run('RELEASE board_action;');
      await log(result.option.type, { optionId: result.option.optionId, value: result.action.value ?? null }, result.action.reason || result.option.reason, 'applied');
    } catch (error) {
      await run('ROLLBACK TO board_action;');
      await run('RELEASE board_action;');
      await log(result.option.type, { optionId: result.option.optionId }, result.action.reason ?? '', 'rejected', error.message);
    }
  }
}

export { applyBoardDecision };
