import { MAX_PARALLEL_PROJECTS } from '../../companies/companyConstants.js';
import { recordLedger } from '../../repositories/simulationCompanyRepository.js';
import { updateTender, updateTenderBid } from '../../repositories/simulationTenderRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { enterCategory, startSpecialModel } from './companyBoardProjects.js';
import { listCategoryLines } from './companyCapacityView.js';
import { loadIndustryContext } from './companyContextService.js';
import { chargeBuyer, ensurePurchaseAllowed } from './procurementSignService.js';
import { closeOtherBids } from './tenderBidClosing.js';
import { signDevelopmentTender } from './tenderContractService.js';

// Pobednik koji tek razvija model: avans i potpisan ugovor odmah, proizvodnja posle razvoja (REQ-SW-290, REQ-SW-297).
// Uslovi se provjeravaju ponovo, jer se firma mogla promijeniti od dana kada je dala ponudu.
function assertCompanyCanDevelop(context, company, tender, bid) {
  if (company.cash + bid.advanceAmount + 1e-6 < Number(bid.details.entryCost ?? 0)) {
    throw conflictError('Kompanija više nema dovoljno novca za razvoj ni uz avans.', 'bid_unfunded');
  }
  const active = context.projects.filter((entry) => entry.companyId === company.id && entry.status === 'active');
  if (bid.details.mode === 'special') {
    if (active.length >= MAX_PARALLEL_PROJECTS) throw conflictError('Kompanija je u međuvremenu zauzela razvojne timove drugim projektima.', 'bid_changed');
    if (listCategoryLines(context, company.id, tender.category).length === 0) throw conflictError('Kompanija više nema proizvodne linije u ovoj kategoriji.', 'bid_changed');
  } else if (active.some((entry) => entry.category === tender.category)) {
    throw conflictError('Kompanija je u međuvremenu već pokrenula ulazak u ovu kategoriju.', 'bid_changed');
  }
}

function startProject(context, company, tender, bid) {
  const option = { category: tender.category, cost: Number(bid.details.entryCost ?? 0), turns: bid.details.projectTurns, tenderBidId: bid.id };
  if (bid.details.mode === 'special') {
    return startSpecialModel(context, company, { ...option, level: bid.details.level, mix: bid.details.mix, position: bid.details.position });
  }
  return enterCategory(context, company, { ...option, entryLevel: bid.details.entryLevel, sourceCategory: bid.details.sourceCategory ?? null, salvageLines: [] });
}

async function awardDevelopmentBid(simulationId, tender, bid, autoAwarded) {
  await ensurePurchaseAllowed(simulationId, tender.stateId, tender.category, tender.quantity);
  const context = await loadIndustryContext(simulationId);
  const company = context.companies.find((entry) => entry.id === bid.companyId);
  if (!company) throw notFoundError('Kompanija više ne postoji.', 'company_not_found');
  assertCompanyCanDevelop(context, company, tender, bid);
  await withTransaction(async () => {
    const turn = context.timeline.turn;
    await chargeBuyer(simulationId, tender.stateId, bid.advanceAmount, tender.armyId);
    await recordLedger({ simulationId, companyId: company.id, turn, entryType: 'buyer_payment', amount: bid.advanceAmount, referenceType: 'tender', referenceId: tender.id, note: `Uplata kupca: avans za tender #${tender.id}` });
    const projectId = await startProject(context, company, tender, bid);
    await updateTenderBid(bid.id, { status: 'won', projectId });
    await updateTender(tender.id, { status: 'development', awardedBidId: bid.id, autoAwarded });
    await signDevelopmentTender({ context, company, tender, bid, readyTurn: turn + Number(bid.details.projectTurns ?? 0) });
    await closeOtherBids(tender, bid.id);
  });
}

export { awardDevelopmentBid };
