import { all } from '../../config/database.js';
import { OFFER_VALIDITY_TURNS } from '../../companies/companyConstants.js';
import { insertNegotiation } from '../../repositories/simulationProcurementNegotiationRepository.js';
import {
  findTender,
  insertTender,
  insertTenderBid,
  listTenders,
  updateTender,
  updateTenderBid
} from '../../repositories/simulationTenderRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { loadIndustryContext } from './companyContextService.js';
import { ensureSimulationCompanies } from './companySeedService.js';
import { validateArmyTarget } from './procurementService.js';
import { ensurePurchaseAllowed, signContractOffer } from './procurementSignService.js';
import { closeOtherBids } from './tenderBidClosing.js';
import { collectTenderBids } from './tenderBidService.js';
import { awardDevelopmentBid } from './tenderDevelopmentService.js';
import { parseAwardRequest, parseTenderRequest } from './tenderValidation.js';

// Tenderi drzave (REQ-SW-287..289): raspisivanje sa trenutnim ponudama, izbor pobednika i otkaz.
async function currentTurn(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  if (!row) throw notFoundError('Simulacija nije pronađena.', 'simulation_not_found');
  return Number(row.turn_number ?? 0);
}

async function persistTender(context, request, bids) {
  const turn = context.timeline.turn;
  return withTransaction(async () => {
    const tenderId = await insertTender({ simulationId: context.simulationId, ...request, createdTurn: turn, expiresTurn: turn });
    const negotiationIds = new Map();
    for (const bid of bids) {
      if (bid.negotiation && !negotiationIds.has(bid.negotiation)) {
        negotiationIds.set(bid.negotiation, await insertNegotiation({
          simulationId: context.simulationId, companyId: bid.companyId, stateId: request.stateId, armyId: request.armyId, quantity: request.quantity,
          status: 'offered', origin: 'tender', createdTurn: turn, expiresTurn: turn + OFFER_VALIDITY_TURNS, ...bid.negotiation
        }));
      }
      await insertTenderBid({ ...bid, simulationId: context.simulationId, tenderId, negotiationId: negotiationIds.get(bid.negotiation) ?? null });
    }
    return tenderId;
  });
}

async function createTender(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  await ensureSimulationCompanies(simulationId);
  const request = parseTenderRequest(payload, await currentTurn(simulationId));
  await validateArmyTarget(simulationId, { ...request, groupId: null });
  const open = await listTenders(simulationId, { stateId: request.stateId, statuses: ['open'] });
  if (open.some((tender) => tender.category === request.category)) {
    throw conflictError('Država već ima otvoren tender za ovu kategoriju; izaberi ponudu ili ga otkaži.', 'tender_open');
  }
  const context = await loadIndustryContext(simulationId, { negotiationHolds: true });
  const buyer = context.buyers.find((entry) => entry.id === request.stateId);
  if (!buyer) throw notFoundError('Država nije pronađena.', 'state_not_found');
  if (buyer.marketBan || buyer.blockedCategories.includes(request.category)) {
    throw conflictError('Država trenutno ne može kupovati ovu kategoriju naoružanja.', 'purchase_blocked');
  }
  await ensurePurchaseAllowed(simulationId, request.stateId, request.category, request.quantity);
  const bids = await collectTenderBids(context, buyer, request);
  const tenderId = await persistTender(context, request, bids);
  return findTender(simulationId, tenderId);
}

async function awardProductBid(simulationId, tender, bid, autoAwarded) {
  const contract = await signContractOffer(simulationId, bid.negotiationId, { variantId: bid.variantId, offerVersion: 1 }, { viaTender: true });
  await withTransaction(async () => {
    await updateTenderBid(bid.id, { status: 'won' });
    await updateTender(tender.id, { status: 'awarded', awardedBidId: bid.id, contractId: contract.id, autoAwarded });
    await closeOtherBids(tender, bid.id);
  });
}

async function awardBid(simulationId, tender, bid, autoAwarded = false) {
  if (bid.kind === 'development') return awardDevelopmentBid(simulationId, tender, bid, autoAwarded);
  return awardProductBid(simulationId, tender, bid, autoAwarded);
}

async function loadOpenTender(simulationId, tenderIdValue) {
  const tender = await findTender(simulationId, parsePositiveInteger(tenderIdValue, 'ID tendera'));
  if (!tender) throw notFoundError('Tender nije pronađen.', 'tender_not_found');
  if (tender.status !== 'open') throw conflictError('Tender više nije otvoren.', 'tender_closed');
  return tender;
}

async function awardTender(simulationIdValue, tenderIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const tender = await loadOpenTender(simulationId, tenderIdValue);
  const { bidId } = parseAwardRequest(payload);
  const bid = tender.bids.find((entry) => entry.id === bidId);
  if (!bid || bid.status !== 'offered') throw validationError('Izabrana ponuda nije važeća ponuda ovog tendera.', 'bid_not_found');
  await awardBid(simulationId, tender, bid, false);
  return findTender(simulationId, tender.id);
}

async function cancelTender(simulationIdValue, tenderIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const tender = await loadOpenTender(simulationId, tenderIdValue);
  await withTransaction(async () => {
    await updateTender(tender.id, { status: 'cancelled' });
    await closeOtherBids(tender, null, 'cancelled');
  });
  return findTender(simulationId, tender.id);
}

async function listSimulationTenders(simulationIdValue, query = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return listTenders(simulationId, { stateId: query.stateId ? parsePositiveInteger(query.stateId, 'Država') : null });
}

async function getTender(simulationIdValue, tenderIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const tender = await findTender(simulationId, parsePositiveInteger(tenderIdValue, 'ID tendera'));
  if (!tender) throw notFoundError('Tender nije pronađen.', 'tender_not_found');
  return tender;
}

export { awardBid, awardTender, cancelTender, createTender, currentTurn, getTender, listSimulationTenders };
