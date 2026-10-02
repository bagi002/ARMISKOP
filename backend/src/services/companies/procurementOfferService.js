import { createHash } from 'node:crypto';
import { getBuyerRating } from '../../repositories/simulationCompanyMarketRepository.js';
import { listEstimates } from '../../repositories/simulationCompanyMemoryRepository.js';
import { listCustomerFamilies } from '../../repositories/simulationProcurementDeliveryRepository.js';
import { decideNegotiation } from '../../companies/agent/agentDecisionPolicy.js';
import { formatCounter } from '../../companies/counterOfferPolicy.js';
import { REJECTION_REASONS } from '../../companies/negotiationStrategyPolicy.js';
import { composeCounterOffer, composeOffer } from './procurementComposeService.js';

// Ponuda ugovora: pravila racunaju, rangiraju i biraju pakete i pisu poruku (REQ-SW-161, REQ-SW-162).
function hashRequest(value) {
  return createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 16);
}

function serializeVariant(pkg, reason) {
  return {
    id: pkg.key,
    key: pkg.key,
    label: pkg.label,
    quantity: pkg.quantity,
    requestedQuantity: pkg.requestedQuantity,
    requestedDeliveryTurn: pkg.requestedDeliveryTurn,
    advanceShare: pkg.advanceShare,
    totalValue: pkg.totalValue,
    payNow: pkg.payNow,
    firstDeliveryTurn: pkg.firstDeliveryTurn,
    lastDeliveryTurn: pkg.lastDeliveryTurn,
    batches: pkg.batches.map((batch) => ({
      seq: batch.seq, dueTurn: batch.dueTurn, quantity: batch.quantity, fromStock: batch.fromStock, atSigning: batch.atSigning,
      unitPrice: batch.unitPrice, baseValue: batch.baseValue, marketAdjustment: batch.marketAdjustment,
      termsAdjustment: batch.termsAdjustment, totalAdjustment: batch.totalAdjustment, termParts: batch.termParts
    })),
    payments: pkg.payments,
    reason: reason || pkg.autoReason,
    internal: { ev: pkg.evaluation.ev, marginRate: pkg.evaluation.marginRate, acceptance: pkg.acceptance }
  };
}

async function loadOfferInputs(company, buyer, product) {
  const estimates = new Map((await listEstimates(company.id, 'accept:')).map((entry) => [entry.key, entry.value]));
  const families = await listCustomerFamilies(company.id);
  return {
    rating: await getBuyerRating(company.id, buyer.id),
    estimates,
    isExistingCustomer: Boolean(families.get(buyer.id)?.includes(product.family))
  };
}

function toOffer(company, composed, previousDiscount) {
  if (composed.rejection) {
    return {
      status: 'rejected', rejectionCode: composed.rejection.code, variants: [], discount: previousDiscount, source: 'rules',
      reason: composed.rejection.message, message: `${company.name}: ${composed.rejection.message}`, buyerClass: composed.profile?.buyerClass ?? null
    };
  }

  // Najvise tri varijante; ako firma ima robu, jedna mora ukljuciti predaju sa stanja (REQ-SW-161).
  const decision = decideNegotiation(composed.ranked, { companyName: company.name, allowedDiscount: composed.allowedDiscount });
  const variants = decision.variants
    .map((choice) => composed.packages.find((pkg) => pkg.key === choice.packageKey))
    .filter(Boolean)
    .map((pkg) => serializeVariant(pkg, pkg.autoReason));

  return {
    status: variants.length > 0 ? 'offered' : 'rejected',
    rejectionCode: variants.length > 0 ? null : 'PRICE',
    variants: variants.slice(0, 3),
    discount: composed.allowedDiscount,
    source: 'rules',
    reason: variants.length > 0 ? null : REJECTION_REASONS.PRICE,
    message: decision.message,
    buyerClass: composed.profile.buyerClass
  };
}

async function buildContractOffer({ context, company, product, buyer, quantity, desired, previousDiscount = 0, requestedDiscount = 0, round = 1 }) {
  const inputs = await loadOfferInputs(company, buyer, product);
  const composed = composeOffer({ context, company, product, buyer, quantity, desired, previousDiscount, requestedDiscount, round, ...inputs });
  return toOffer(company, composed, previousDiscount);
}

// Kontraponuda sa jednim obaveznim parametrom (REQ-SW-178).
async function buildCounterOffer({ context, company, product, buyer, quantity, desired, previousDiscount = 0, counter }) {
  const inputs = await loadOfferInputs(company, buyer, product);
  const composed = composeCounterOffer({ context, company, product, buyer, quantity, desired, previousDiscount, counter, ...inputs });
  const offer = toOffer(company, composed, previousDiscount);
  if (offer.status === 'offered') {
    offer.message = `${company.name} prihvata zahtjev (${formatCounter(counter, context.timeline.turn)}) i nudi ${offer.variants.length === 1 ? 'jednu varijantu' : `${offer.variants.length} varijante`}; ostale uslove prilagodjava zalihi i kapacitetu.`;
  }
  return offer;
}

export { buildContractOffer, buildCounterOffer, hashRequest };
