import { all } from '../../config/database.js';
import { OFFER_VALIDITY_TURNS } from '../../companies/companyConstants.js';
import { recordLedger } from '../../repositories/simulationCompanyRepository.js';
import { insertNegotiation, setNegotiationStatus } from '../../repositories/simulationProcurementNegotiationRepository.js';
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
import { enterCategory } from './companyBoardProjects.js';
import { loadIndustryContext } from './companyContextService.js';
import { ensureSimulationCompanies } from './companySeedService.js';
import { validateArmyTarget } from './procurementService.js';
import { chargeBuyer, ensurePurchaseAllowed, signContractOffer } from './procurementSignService.js';
import { collectTenderBids } from './tenderBidService.js';
import { signDevelopmentTender } from './tenderContractService.js';
import { parseAwardRequest, parseTenderRequest } from './tenderValidation.js';

// Tenderi drzave (REQ-SW-287..289): raspisivanje sa trenutnim ponudama, izbor pobednika i otkaz.
async function currentTurn(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  if (!row) throw notFoundError('Simulacija nije pronadjena.', 'simulation_not_found');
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
    throw conflictError('Drzava vec ima otvoren tender za ovu kategoriju; izaberi ponudu ili ga otkazi.', 'tender_open');
  }
  const context = await loadIndustryContext(simulationId, { negotiationHolds: true });
  const buyer = context.buyers.find((entry) => entry.id === request.stateId);
  if (!buyer) throw notFoundError('Drzava nije pronadjena.', 'state_not_found');
  if (buyer.marketBan || buyer.blockedCategories.includes(request.category)) {
    throw conflictError('Drzava trenutno ne moze kupovati ovu kategoriju naoruzanja.', 'purchase_blocked');
  }
  await ensurePurchaseAllowed(simulationId, request.stateId, request.category, request.quantity);
  const bids = await collectTenderBids(context, buyer, request);
  const tenderId = await persistTender(context, request, bids);
  return findTender(simulationId, tenderId);
}

async function closeOtherBids(tender, winnerId, status = 'lost') {
  const winnerNegotiationId = tender.bids.find((entry) => entry.id === winnerId)?.negotiationId ?? null;
  const cancelled = new Set();
  for (const bid of tender.bids.filter((entry) => entry.id !== winnerId && entry.status === 'offered')) {
    await updateTenderBid(bid.id, { status });
    if (!bid.negotiationId || bid.negotiationId === winnerNegotiationId || cancelled.has(bid.negotiationId)) continue;
    cancelled.add(bid.negotiationId);
    await setNegotiationStatus(bid.negotiationId, 'cancelled');
  }
}

async function awardProductBid(simulationId, tender, bid, autoAwarded) {
  const contract = await signContractOffer(simulationId, bid.negotiationId, { variantId: bid.variantId, offerVersion: 1 }, { viaTender: true });
  await withTransaction(async () => {
    await updateTenderBid(bid.id, { status: 'won' });
    await updateTender(tender.id, { status: 'awarded', awardedBidId: bid.id, contractId: contract.id, autoAwarded });
    await closeOtherBids(tender, bid.id);
  });
}

// Pobednik koji tek razvija model: avans i potpisan ugovor odmah, proizvodnja posle razvoja (REQ-SW-290, REQ-SW-297).
async function awardDevelopmentBid(simulationId, tender, bid, autoAwarded) {
  await ensurePurchaseAllowed(simulationId, tender.stateId, tender.category, tender.quantity);
  const context = await loadIndustryContext(simulationId);
  const company = context.companies.find((entry) => entry.id === bid.companyId);
  if (!company) throw notFoundError('Kompanija vise ne postoji.', 'company_not_found');
  const entryCost = Number(bid.details.entryCost ?? 0);
  if (company.cash + bid.advanceAmount + 1e-6 < entryCost) throw conflictError('Kompanija vise nema dovoljno novca za razvoj ni uz avans.', 'bid_unfunded');
  const busy = context.projects.some((entry) => entry.companyId === company.id && entry.category === tender.category && entry.status === 'active');
  if (busy) throw conflictError('Kompanija je u medjuvremenu vec pokrenula ulazak u ovu kategoriju.', 'bid_changed');
  await withTransaction(async () => {
    const turn = context.timeline.turn;
    await chargeBuyer(simulationId, tender.stateId, bid.advanceAmount, tender.armyId);
    await recordLedger({ simulationId, companyId: company.id, turn, entryType: 'buyer_payment', amount: bid.advanceAmount, referenceType: 'tender', referenceId: tender.id, note: `Uplata kupca: avans za tender #${tender.id}` });
    const projectId = await enterCategory(context, company, {
      category: tender.category, cost: entryCost, turns: bid.details.projectTurns, entryLevel: bid.details.entryLevel,
      sourceCategory: bid.details.sourceCategory ?? null, salvageLines: [], tenderBidId: bid.id
    });
    await updateTenderBid(bid.id, { status: 'won', projectId });
    await updateTender(tender.id, { status: 'development', awardedBidId: bid.id, autoAwarded });
    await signDevelopmentTender({ context, company, tender, bid, readyTurn: turn + Number(bid.details.projectTurns ?? 0) });
    await closeOtherBids(tender, bid.id);
  });
}

async function awardBid(simulationId, tender, bid, autoAwarded = false) {
  if (bid.kind === 'development') return awardDevelopmentBid(simulationId, tender, bid, autoAwarded);
  return awardProductBid(simulationId, tender, bid, autoAwarded);
}

async function loadOpenTender(simulationId, tenderIdValue) {
  const tender = await findTender(simulationId, parsePositiveInteger(tenderIdValue, 'ID tendera'));
  if (!tender) throw notFoundError('Tender nije pronadjen.', 'tender_not_found');
  if (tender.status !== 'open') throw conflictError('Tender vise nije otvoren.', 'tender_closed');
  return tender;
}

async function awardTender(simulationIdValue, tenderIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const tender = await loadOpenTender(simulationId, tenderIdValue);
  const { bidId } = parseAwardRequest(payload);
  const bid = tender.bids.find((entry) => entry.id === bidId);
  if (!bid || bid.status !== 'offered') throw validationError('Izabrana ponuda nije vazeca ponuda ovog tendera.', 'bid_not_found');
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
  return listTenders(simulationId, { stateId: query.stateId ? parsePositiveInteger(query.stateId, 'Drzava') : null });
}

async function getTender(simulationIdValue, tenderIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const tender = await findTender(simulationId, parsePositiveInteger(tenderIdValue, 'ID tendera'));
  if (!tender) throw notFoundError('Tender nije pronadjen.', 'tender_not_found');
  return tender;
}

export { awardBid, awardTender, cancelTender, closeOtherBids, createTender, currentTurn, getTender, listSimulationTenders };
