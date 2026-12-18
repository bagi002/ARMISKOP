import { all, run } from '../../config/database.js';
import { scaleHoldingDistribution } from '../../companies/contractAllocationPolicy.js';
import { insertOrder } from '../../repositories/simulationCompanyAssetRepository.js';
import { reserveFreeUnits, saveReservations } from '../../repositories/simulationCompanyInventoryRepository.js';
import { insertEvent } from '../../repositories/simulationCompanyMarketRepository.js';
import {
  findContract,
  findContractByNegotiation,
  insertContract,
  updateBatch
} from '../../repositories/simulationProcurementContractRepository.js';
import { findNegotiation, setNegotiationStatus } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { ensureWeaponsAllowedByConfederation } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { ensurePeaceArmsLimitAllowsPurchase } from '../../repositories/simulationPeaceObligationRepository.js';
import { resolveUnPurchaseRestrictionForState } from '../../repositories/simulationUnPolicyReadRepository.js';
import { recordStateExpense } from '../../repositories/simulationStateExpenseRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { loadIndustryContext } from './companyContextService.js';
import { recordBuyerPayment, recordNegotiationOutcome, recordPreferenceSample } from './companyLearningService.js';
import { creditBuyerPayment } from './contractFundsService.js';
import { deliverContractBatch } from './contractDeliveryService.js';
import { findArmyDefaultGroupId } from '../../repositories/simulationArmyStructureShared.js';
import { validateArmyTarget } from './procurementService.js';
import { parseSignRequest } from './procurementValidation.js';
import { ensureMilitaryBudget } from '../armyBudget/armyBudgetGuard.js';

// Potpis tacne verzije ponude (REQ-SW-164): sve provere ponovo, naplata, rezervacija, nalozi i predaja sa stanja.
// Uplata pri potpisu (avans i roba sa stanja) odmah je na racunu firme (REQ-SW-190).
// Mirovni limit uracunava vec ugovorene a nepredate komade, da paralelni ugovori ne budu zaobilaznica.
// Bez izabrane jedinice oprema ide u Rezervu vojske (REQ-SW-205) — bez koraka pitanja gdje rasporediti.
async function pendingCategoryQuantity(simulationId, stateId, category) {
  const [row] = await all(
    `SELECT COALESCE(SUM(b.quantity), 0) AS total FROM simulation_procurement_batches b
     INNER JOIN simulation_procurement_contracts k ON k.id = b.contract_id
     INNER JOIN simulation_company_products p ON p.id = k.product_id
     WHERE k.simulation_id = ? AND k.state_id = ? AND p.category = ? AND b.status IN ('pending', 'ready');`,
    [simulationId, stateId, category]
  );
  return Number(row?.total ?? 0);
}

async function ensurePurchaseAllowed(simulationId, stateId, category, quantity) {
  const restriction = await resolveUnPurchaseRestrictionForState(simulationId, stateId, category);
  if (restriction.isBlocked) throw conflictError(restriction.message, 'un_restriction');
  // Limit KF po tipu naoruzanja clanice (REQ-SW-754).
  await ensureWeaponsAllowedByConfederation(simulationId, stateId, { [category]: quantity });
  const pending = await pendingCategoryQuantity(simulationId, stateId, category);
  await ensurePeaceArmsLimitAllowsPurchase(simulationId, stateId, category, quantity + pending);
}

// Uplata pri potpisu ide iz budzeta vojske koja prima opremu i mora ostaviti njene obaveze (REQ-SW-384).
async function chargeBuyer(simulationId, stateId, amount, armyId = null) {
  if (amount <= 0) return;
  const budgetOptions = await ensureMilitaryBudget({ stateId, armyId, category: STATE_EXPENSE.WEAPON_PROCUREMENT, amount });
  const result = await run(
    'UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;',
    [amount, simulationId, stateId, amount]
  );
  if (Number(result.changes) !== 1) throw conflictError('Drzava nema dovoljno budzeta za uplatu pri potpisu.', 'insufficient_budget');
  await recordStateExpense(stateId, STATE_EXPENSE.WEAPON_PROCUREMENT, amount, budgetOptions);
}

function resolveTarget(negotiation, request) {
  if (negotiation.armyId) return { armyId: negotiation.armyId, groupId: negotiation.groupId, holdingDistribution: negotiation.holdingDistribution };
  if (!request.armyId) throw validationError('Za ovu ponudu izaberi vojsku koja prima opremu.', 'army_required');
  return { armyId: request.armyId, groupId: request.groupId ?? null, holdingDistribution: request.holdingDistribution ?? null };
}

async function ensureReserveGroupTarget(simulationId, target) {
  // Naruceno naoruzanje ide iskljucivo u Rezervu (#366); izabrana jedinica/raspodjela se ignorise.
  const reserveId = await findArmyDefaultGroupId(simulationId, target.armyId);
  if (!reserveId) {
    throw conflictError('Vojska nema grupu Rezerva za prijem opreme.', 'reserve_missing');
  }
  return {
    ...target,
    groupId: reserveId,
    holdingDistribution: null,
    allocationPending: false
  };
}

async function persistContract({ simulationId, negotiation, variant, target, product, timeline }) {
  const installments = variant.payments.filter((payment) => payment.kind === 'installment')
    .map((payment, index) => ({ seq: index + 1, dueTurn: payment.dueTurn, amount: payment.amount }));
  const { contractId, batchIds } = await insertContract({
    simulationId, companyId: negotiation.companyId, productId: product.id, negotiationId: negotiation.id, stateId: negotiation.stateId,
    ...target, quantity: variant.quantity, totalValue: variant.totalValue, signedTurn: timeline.turn,
    terms: { variantKey: variant.key, label: variant.label, advanceShare: variant.advanceShare, discount: negotiation.discount, payments: variant.payments },
    batches: variant.batches.map((batch) => ({ ...batch, pricing: {
      baseValue: batch.baseValue, marketAdjustment: batch.marketAdjustment, termsAdjustment: batch.termsAdjustment, totalAdjustment: batch.totalAdjustment,
      termParts: batch.termParts
    } })),
    installments
  });
  const payNow = variant.payments[0]?.amount ?? 0;
  await chargeBuyer(simulationId, negotiation.stateId, payNow, target.armyId);
  await creditBuyerPayment({ simulationId, contract: { id: contractId, companyId: negotiation.companyId }, amount: payNow, turn: timeline.turn, idempotencyKey: `sign:${negotiation.id}`, note: 'uplata pri potpisu' });
  return { contractId, batchIds };
}

async function prepareBatches({ simulationId, negotiation, variant, batchIds, product, timeline }) {
  for (const [index, batch] of variant.batches.entries()) {
    const batchId = batchIds[index];
    if (batch.fromStock) {
      await saveReservations(batchId, await reserveFreeUnits(simulationId, product.id, batch.quantity));
      await updateBatch(batchId, { status: 'ready', readyQuantity: batch.quantity });
    } else {
      await insertOrder({ simulationId, companyId: negotiation.companyId, productId: product.id, contractBatchId: batchId, quantity: batch.quantity, unitCost: product.unitCost, dueTurn: batch.dueTurn, createdTurn: timeline.turn });
    }
  }
}

async function signContractOffer(simulationIdValue, negotiationIdValue, payload, options = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const negotiationId = parsePositiveInteger(negotiationIdValue, 'ID pregovora');
  const request = { ...parseSignRequest(payload), armyId: payload?.armyId ? Number(payload.armyId) : null, groupId: payload?.groupId ? Number(payload.groupId) : null, holdingDistribution: payload?.holdingDistribution ?? null };
  const negotiation = await findNegotiation(simulationId, negotiationId);
  if (!negotiation) throw notFoundError('Pregovor nije pronadjen.', 'negotiation_not_found');

  const existing = await findContractByNegotiation(negotiationId);
  if (existing) return findContract(simulationId, existing.id);
  if (negotiation.status !== 'offered') throw conflictError('Ponuda vise nije otvorena za potpis.', 'negotiation_closed');
  if (negotiation.origin === 'tender' && !options.viaTender) throw conflictError('Ponuda je deo tendera; izaberi je na kartici Tenderi.', 'tender_offer');
  if (negotiation.offerVersion !== request.offerVersion) throw conflictError('Ponuda je u medjuvremenu promenjena; pregledaj novu verziju.', 'offer_version_changed');

  const context = await loadIndustryContext(simulationId, { negotiationHolds: true, excludeNegotiationId: negotiation.id });
  if (negotiation.expiresTurn < context.timeline.turn) throw conflictError('Ponuda je istekla; zatrazi novu.', 'offer_expired');
  const variant = negotiation.variants.find((entry) => entry.id === request.variantId);
  if (!variant) throw validationError('Izabrana varijanta ne postoji u ovoj ponudi.', 'variant_not_found');
  const product = context.productViews.find((entry) => entry.id === negotiation.productId);
  let target = await ensureReserveGroupTarget(simulationId, resolveTarget(negotiation, request));
  if (variant.quantity < negotiation.quantity) {
    target = {
      ...target,
      holdingDistribution: scaleHoldingDistribution(target.holdingDistribution, variant.quantity)
    };
  }
  await validateArmyTarget(simulationId, { ...target, stateId: negotiation.stateId });
  if (variant.batches.some((batch) => batch.fromStock) && product.freeStock < variant.batches.filter((batch) => batch.fromStock).reduce((sum, batch) => sum + batch.quantity, 0)) {
    const reason = product.heldStock > 0 ? ' Deo zalihe je rezervisan u otvorenim pregovorima drugih drzava.' : '';
    throw conflictError(`Kompanija vise nema tu kolicinu na stanju; zatrazi novu ponudu.${reason}`, 'offer_changed');
  }
  await ensurePurchaseAllowed(simulationId, negotiation.stateId, product.category, variant.quantity);

  const contractId = await withTransaction(async () => {
    const { contractId: id, batchIds } = await persistContract({ simulationId, negotiation, variant, target, product, timeline: context.timeline });
    await prepareBatches({ simulationId, negotiation, variant, batchIds, product, timeline: context.timeline });
    await insertEvent({ simulationId, companyId: negotiation.companyId, productId: product.id, stateId: negotiation.stateId, category: product.category,
      eventType: 'order', quantity: variant.quantity, unitPrice: variant.totalValue / variant.quantity, value: variant.totalValue, contractId: id, turn: context.timeline.turn });
    await setNegotiationStatus(negotiation.id, 'signed', id);
    const contract = await findContract(simulationId, id);
    if (contract.allocationPending) return id;
    for (const batch of contract.batches.filter((entry) => variant.batches.find((source) => source.seq === entry.seq)?.atSigning)) {
      await deliverContractBatch({ simulationId, contract, batch, product, timeline: context.timeline });
    }
    return id;
  });

  await recordNegotiationOutcome({ companyId: negotiation.companyId, category: product.category, variant, accepted: true, turn: context.timeline.turn });
  if (Number(variant.payNow ?? variant.payments?.[0]?.amount ?? 0) > 0) {
    await recordBuyerPayment({ companyId: negotiation.companyId, buyer: { id: negotiation.stateId }, eventType: 'paid', turn: context.timeline.turn });
  }
  await recordPreferenceSample({ companies: context.companies, category: product.category, chosen: product, offers: context.productViews, turn: context.timeline.turn });
  return findContract(simulationId, contractId);
}

export { chargeBuyer, ensurePurchaseAllowed, signContractOffer };
