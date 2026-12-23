import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { MAX_NEGOTIATION_ROUNDS, OFFER_VALIDITY_TURNS } from '../../companies/companyConstants.js';
import { applyCounter, formatCounter } from '../../companies/counterOfferPolicy.js';
import { findNegotiation, updateNegotiationOffer } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { conflictError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { recordOfferDemand } from './companyDemandService.js';
import { loadIndustryContext } from './companyContextService.js';
import { buildCounterOffer, hashRequest } from './procurementOfferService.js';
import { loadOpenNegotiation, resolveParticipants } from './procurementService.js';
import { sanitizeNegotiationForViewer } from './negotiationVisibility.js';
import { parseCounterRequest } from './procurementValidation.js';

// Kontraponuda drzave: korekcija jednog parametra; firma je ispostuje uz korekciju ostalih ili je odbija (REQ-SW-178).
function acceptedFields(negotiation, offer, { quantity, desired, requestKey, expiresTurn }) {
  return {
    status: offer.status, discount: offer.discount, variants: offer.variants, message: offer.message, source: offer.source,
    rejectionCode: null, desired, quantity, requestKey, expiresTurn,
    holdingDistribution: quantity === negotiation.quantity ? negotiation.holdingDistribution : null
  };
}

// Odbijena kontraponuda ostavlja prethodnu ponudu i njen rok vazenja.
function rejectedFields(negotiation, offer, counter, currentTurn) {
  return {
    status: negotiation.status, discount: negotiation.discount, variants: negotiation.variants, source: offer.source,
    message: `${negotiation.companyName} odbija kontraponudu (${formatCounter(counter, currentTurn)}): ${offer.reason} Prethodna ponuda i dalje važi.`,
    rejectionCode: negotiation.rejectionCode, desired: negotiation.desired, quantity: negotiation.quantity,
    requestKey: negotiation.requestKey, expiresTurn: negotiation.expiresTurn, holdingDistribution: negotiation.holdingDistribution
  };
}

async function counterContractOffer(simulationIdValue, negotiationIdValue, payload, options = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const negotiation = await loadOpenNegotiation(simulationId, negotiationIdValue);
  const counter = parseCounterRequest(payload);
  const { quantity, desired } = applyCounter(negotiation, counter);
  const requestKey = hashRequest({ quantity, desired });
  const context = await loadIndustryContext(simulationId, { negotiationHolds: true, excludeNegotiationId: negotiation.id });
  const counterKey = hashRequest({ counter, turn: context.timeline.turn });

  if (requestKey === negotiation.requestKey || negotiation.lastCounter?.key === counterKey) {
    return sanitizeNegotiationForViewer(negotiation, options.player);
  }
  if (negotiation.round >= MAX_NEGOTIATION_ROUNDS) {
    throw conflictError('Ovo je posljednja ponuda kompanije; potpiši je ili odustani.', 'final_offer');
  }

  const { product, company, buyer } = resolveParticipants(context, negotiation.productId, negotiation.stateId);
  const offer = await buildCounterOffer({ context, company, product, buyer, quantity, desired, previousDiscount: negotiation.discount, counter });
  const accepted = offer.status === 'offered';
  const fields = accepted
    ? acceptedFields(negotiation, offer, { quantity, desired, requestKey, expiresTurn: context.timeline.turn + OFFER_VALIDITY_TURNS })
    : rejectedFields(negotiation, offer, counter, context.timeline.turn);
  const round = negotiation.round + 1;
  const lastCounter = {
    key: counterKey, parameter: counter.parameter, value: counter.value, label: formatCounter(counter, context.timeline.turn),
    accepted, rejectionCode: accepted ? null : offer.rejectionCode, reason: accepted ? null : offer.reason, round, turn: context.timeline.turn
  };

  await withTransaction(async () => {
    await updateNegotiationOffer(negotiation.id, {
      ...fields, round, armyId: negotiation.armyId, groupId: negotiation.groupId, lastCounter
    });
    await recordOfferDemand({ context, company, product, buyer, quantity, desired, negotiationId: negotiation.id, offerVersion: negotiation.offerVersion + 1 });
  });
  return sanitizeNegotiationForViewer(await findNegotiation(simulationId, negotiation.id), options.player);
}

export { counterContractOffer };
