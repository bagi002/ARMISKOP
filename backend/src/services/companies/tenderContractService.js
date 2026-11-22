import { all } from '../../config/database.js';
import { DEVELOPMENT_BID } from '../../companies/tenderBidPolicy.js';
import { CAPACITY_RULES } from '../../companies/companyConstants.js';
import { resolveReferenceProduct, resolveTrialUnits, resolveUnitCost } from '../../companies/productCostPolicy.js';
import { resolveDesignStats, resolveProductLevel } from '../../companies/productDesignPolicy.js';
import { insertOrder } from '../../repositories/simulationCompanyAssetRepository.js';
import { insertEvent } from '../../repositories/simulationCompanyMarketRepository.js';
import { insertProduct } from '../../repositories/simulationCompanyProductRepository.js';
import { applyContractMoney, insertContract, insertPayment } from '../../repositories/simulationProcurementContractRepository.js';
import { insertNegotiation, setNegotiationStatus } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { updateTender } from '../../repositories/simulationTenderRepository.js';
import { findArmyDefaultGroupId } from '../../repositories/simulationArmyStructureShared.js';
import { conflictError } from '../warErrors.js';
import { resolveProjectName } from '../procurementTurn/turnProjects.js';

// Ugovor sa tendera sa razvojem (REQ-SW-290, REQ-SW-297): potpisuje se pri izboru ponude, za model koji je u razvoju.
// Bez sopstvene transakcije; pozivalac je u transakciji izbora ponude ili obracuna poteza.
const MAX_BATCHES = 4;

function planBatches(bid, readyTurn) {
  const unitsPerTurn = Math.max(1, Number(bid.details.unitsPerTurn ?? 1));
  const startTurn = readyTurn + DEVELOPMENT_BID.rampTurns;
  const productionTurns = Math.max(1, Math.ceil(bid.quantity / unitsPerTurn));
  const count = Math.min(MAX_BATCHES, productionTurns, bid.quantity);
  const base = Math.floor(bid.quantity / count);
  return Array.from({ length: count }, (_, index) => ({
    seq: index + 1,
    dueTurn: startTurn + Math.ceil((productionTurns * (index + 1)) / count) - 1,
    quantity: base + (index < bid.quantity - base * count ? 1 : 0)
  }));
}

function planInstallments(batches, bid) {
  const remaining = Math.max(0, bid.totalValue - bid.advanceAmount);
  let allocated = 0;
  return batches.map((batch, index) => {
    const amount = index === batches.length - 1
      ? Number((remaining - allocated).toFixed(2))
      : Number(((batch.quantity / bid.quantity) * remaining).toFixed(2));
    allocated += amount;
    return { seq: batch.seq, dueTurn: batch.dueTurn, amount };
  });
}

async function loadProductDraft(productId) {
  const [row] = await all('SELECT category, attack, defense, health FROM simulation_company_products WHERE id = ?;', [productId]);
  return row ? { category: row.category, attack: Number(row.attack), defense: Number(row.defense), health: Number(row.health) } : null;
}

async function insertContractOrders({ context, company, productId, batches, batchIds }) {
  const draft = await loadProductDraft(productId);
  const unitCost = draft ? resolveUnitCost(draft) : 0;
  for (const [index, batch] of batches.entries()) {
    await insertOrder({ simulationId: context.simulationId, companyId: company.id, productId, contractBatchId: batchIds[index], quantity: batch.quantity, unitCost, dueTurn: batch.dueTurn, createdTurn: context.timeline.turn });
  }
}

// Model se imenuje i upisuje odmah u fazi "development": nije na marketu niti u zivotnom ciklusu do kraja razvoja.
async function designTenderProduct(context, company, tender, bid, readyTurn) {
  const level = resolveProductLevel(bid.details.entryLevel, 'standard');
  const stats = resolveDesignStats(tender.category, level, 'balanced');
  const project = { projectType: 'category', category: tender.category, details: {} };
  const naming = await resolveProjectName(context, company, project, null, bid.details.entryLevel);
  const linePoints = resolveReferenceProduct(tender.category).modulePoints * CAPACITY_RULES.entryModuleShare;
  return insertProduct({
    simulationId: context.simulationId, companyId: company.id, ...naming, variant: 'base', category: tender.category, ...stats,
    level, position: 'standard', mix: 'balanced', phase: 'development', productionStatus: 'trial', forecast: 0.5,
    trialUnits: resolveTrialUnits({ category: tender.category, ...stats }, linePoints), launchStrategy: 'neutral', launchedTurn: readyTurn
  });
}

async function persistTenderContract({ context, company, tender, bid, productId, readyTurn, withOrders }) {
  const turn = context.timeline.turn;
  const batches = planBatches(bid, readyTurn).map((batch) => ({ ...batch, unitPrice: bid.unitPrice, pricing: { baseValue: bid.unitPrice, tenderId: tender.id } }));
  const installments = planInstallments(batches, bid);
  const payments = [{ seq: 0, dueTurn: tender.createdTurn, amount: bid.advanceAmount, kind: 'advance' }, ...installments.map((entry) => ({ ...entry, kind: 'installment' }))];
  const variant = { id: 'tender', key: 'tender', label: 'Tender', quantity: bid.quantity, totalValue: bid.totalValue, advanceShare: bid.advanceShare, batches, payments };

  const negotiationId = await insertNegotiation({
    simulationId: context.simulationId, companyId: company.id, productId, stateId: tender.stateId, armyId: tender.armyId, quantity: bid.quantity,
    status: 'offered', variants: [variant], message: `Ugovor iz tendera #${tender.id}`, origin: 'tender', createdTurn: turn, expiresTurn: turn
  });
  // Bez izabrane jedinice oprema ide u Rezervu (REQ-SW-205) — ne ceka rucni raspored.
  let groupId = tender.groupId ?? null;
  let holdingDistribution = tender.holdingDistribution ?? null;
  if (!groupId) {
    groupId = await findArmyDefaultGroupId(context.simulationId, tender.armyId);
    if (!groupId) throw conflictError('Vojska nema grupu Rezerva za prijem opreme.', 'reserve_missing');
    holdingDistribution = null;
  }
  const { contractId, batchIds } = await insertContract({
    simulationId: context.simulationId, companyId: company.id, productId, negotiationId, stateId: tender.stateId, armyId: tender.armyId,
    groupId, holdingDistribution, quantity: bid.quantity, totalValue: bid.totalValue,
    signedTurn: turn, allocationPending: false,
    terms: { variantKey: 'tender', label: 'Tender', advanceShare: bid.advanceShare, discount: 0, payments, tenderId: tender.id, developmentReadyTurn: readyTurn },
    batches, installments
  });
  await setNegotiationStatus(negotiationId, 'signed', contractId);
  await applyContractMoney(contractId, { escrow: bid.advanceAmount, paid: bid.advanceAmount });
  await insertPayment({ contractId, kind: 'payment', amount: bid.advanceAmount, turn, idempotencyKey: `tender:${tender.id}`, note: 'avans iz tendera' });
  if (withOrders) await insertContractOrders({ context, company, productId, batches, batchIds });
  await insertEvent({ simulationId: context.simulationId, companyId: company.id, productId, stateId: tender.stateId, category: tender.category,
    eventType: 'order', quantity: bid.quantity, unitPrice: bid.unitPrice, value: bid.totalValue, contractId, turn });
  return contractId;
}

// Izbor ponude sa razvojem: model u razvoju + potpisan ugovor odmah; nalozi proizvodnje nastaju kad se razvoj zavrsi.
async function signDevelopmentTender({ context, company, tender, bid, readyTurn }) {
  const productId = await designTenderProduct(context, company, tender, bid, readyTurn);
  const contractId = await persistTenderContract({ context, company, tender, bid, productId, readyTurn, withOrders: false });
  await updateTender(tender.id, { status: 'development', contractId });
  return { productId, contractId };
}

export { insertContractOrders, persistTenderContract, signDevelopmentTender };
