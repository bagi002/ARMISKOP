import { all } from '../../config/database.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { recordOfferDemand } from './companyDemandService.js';
import { OFFER_VALIDITY_TURNS } from '../../companies/companyConstants.js';
import {
  findNegotiation,
  insertNegotiation,
  listNegotiations,
  setNegotiationStatus
} from '../../repositories/simulationProcurementNegotiationRepository.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { ensureSimulationCompanies } from './companySeedService.js';
import { loadIndustryContext } from './companyContextService.js';
import { recordNegotiationOutcome } from './companyLearningService.js';
import { buildContractOffer, hashRequest } from './procurementOfferService.js';
import { sanitizeNegotiationForViewer, sanitizeNegotiationsForViewer } from './negotiationVisibility.js';
import { parseOfferRequest } from './procurementValidation.js';

// Zahtev za ponudu ugovora i odustajanje (REQ-SW-161, REQ-SW-162); kontraponuda je u procurementCounterService.
async function validateArmyTarget(simulationId, request) {
  const [army] = await all('SELECT id, state_id FROM simulation_armies WHERE simulation_id = ? AND id = ?;', [simulationId, request.armyId]);
  if (!army || Number(army.state_id) !== request.stateId) {
    throw validationError('Vojska mora pripadati drzavi koja kupuje.', 'army_state_mismatch');
  }
  if (request.groupId) {
    const [group] = await all('SELECT id, group_type FROM simulation_army_groups WHERE army_id = ? AND id = ?;', [request.armyId, request.groupId]);
    if (!group) throw validationError('Grupa ne pripada izabranoj vojsci.', 'group_not_found');
    if (group.group_type !== 'holding' && request.holdingDistribution) {
      throw validationError('Rucna raspodela je dozvoljena samo za holding grupu.', 'invalid_distribution');
    }
  }
}

function resolveParticipants(context, productId, stateId) {
  const product = context.productViews.find((entry) => entry.id === productId);
  if (!product) throw notFoundError('Proizvod nije pronadjen u ovoj simulaciji.', 'product_not_found');
  const company = context.companies.find((entry) => entry.id === product.companyId);
  const buyer = context.buyers.find((entry) => entry.id === stateId);
  if (!buyer) throw notFoundError('Drzava kupac nije pronadjena.', 'state_not_found');
  return { product, company, buyer };
}

async function requestContractOffer(simulationIdValue, payload, options = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const request = parseOfferRequest(payload);
  await ensureSimulationCompanies(simulationId);
  await validateArmyTarget(simulationId, request);
  const context = await loadIndustryContext(simulationId, { negotiationHolds: true });
  const { product, company, buyer } = resolveParticipants(context, request.productId, request.stateId);
  const offer = await buildContractOffer({
    context, company, product, buyer, quantity: request.quantity, desired: request.desired,
    requestedDiscount: request.desired.requestedDiscount ?? 0
  });
  const negotiationId = await withTransaction(async () => {
    const id = await insertNegotiation({
    simulationId, companyId: company.id, productId: product.id, stateId: buyer.id, armyId: request.armyId, groupId: request.groupId,
    holdingDistribution: request.holdingDistribution, quantity: request.quantity, desired: request.desired, status: offer.status,
    discount: offer.discount, variants: offer.variants, message: offer.message, source: offer.source, rejectionCode: offer.rejectionCode,
    requestKey: hashRequest({ quantity: request.quantity, desired: request.desired }), createdTurn: context.timeline.turn,
    expiresTurn: context.timeline.turn + OFFER_VALIDITY_TURNS
    });
    await recordOfferDemand({ context, company, product, buyer, quantity: request.quantity, desired: request.desired, negotiationId: id, offerVersion: 1 });
    return id;
  });
  return sanitizeNegotiationForViewer(await findNegotiation(simulationId, negotiationId), options.player);
}

async function loadOpenNegotiation(simulationId, negotiationIdValue) {
  const negotiation = await findNegotiation(simulationId, parsePositiveInteger(negotiationIdValue, 'ID pregovora'));
  if (!negotiation) throw notFoundError('Pregovor nije pronadjen.', 'negotiation_not_found');
  if (negotiation.status !== 'offered') throw conflictError('Pregovor vise nije otvoren.', 'negotiation_closed');
  if (negotiation.origin === 'tender') throw conflictError('Ponuda je deo tendera; izaberi je ili otkazi tender na kartici Tenderi.', 'tender_offer');
  return negotiation;
}

async function cancelContractNegotiation(simulationIdValue, negotiationIdValue, options = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const negotiation = await loadOpenNegotiation(simulationId, negotiationIdValue);
  await setNegotiationStatus(negotiation.id, 'cancelled');
  await recordNegotiationOutcome({
    companyId: negotiation.companyId, category: negotiation.category, variant: negotiation.variants[0], accepted: false, turn: negotiation.createdTurn
  });
  return sanitizeNegotiationForViewer(await findNegotiation(simulationId, negotiation.id), options.player);
}

async function listContractNegotiations(simulationIdValue, query = {}, options = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const negotiations = await listNegotiations(simulationId, {
    stateId: query.stateId ? parsePositiveInteger(query.stateId, 'Drzava') : null,
    companyId: query.companyId ? parsePositiveInteger(query.companyId, 'Kompanija') : null
  });
  return sanitizeNegotiationsForViewer(negotiations, options.player);
}

async function getContractNegotiation(simulationIdValue, negotiationIdValue, options = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const negotiation = await findNegotiation(simulationId, parsePositiveInteger(negotiationIdValue, 'ID pregovora'));
  if (!negotiation) throw notFoundError('Pregovor nije pronadjen.', 'negotiation_not_found');
  return sanitizeNegotiationForViewer(negotiation, options.player);
}

export {
  cancelContractNegotiation,
  getContractNegotiation,
  listContractNegotiations,
  loadOpenNegotiation,
  requestContractOffer,
  resolveParticipants,
  validateArmyTarget
};
