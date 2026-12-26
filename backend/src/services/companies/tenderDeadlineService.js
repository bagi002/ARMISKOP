import { listTenders, updateTender } from '../../repositories/simulationTenderRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { closeOtherBids } from './tenderBidClosing.js';
import { awardBid, currentTurn } from './tenderService.js';

// Najbolja ponuda tendera koja jos vazi; vraca dobitnu ponudu ili null. preferProducts: gotov proizvod prije
// razvoja novog modela (general, REQ-SW-504), inace samo po ocjeni (REQ-SW-289).
async function awardBestBid(simulationId, tender, { autoAwarded = true, preferProducts = false } = {}) {
  const rank = (bid) => (preferProducts && bid.kind === 'product' ? 1 : 0);
  const ranked = tender.bids.filter((bid) => bid.status === 'offered')
    .sort((left, right) => rank(right) - rank(left) || Number(right.score ?? 0) - Number(left.score ?? 0));
  for (const bid of ranked) {
    try {
      await awardBid(simulationId, tender, bid, autoAwarded);
      return bid;
    } catch (error) {
      console.warn(`Tender ${tender.id}: ponuda ${bid.id} više ne važi (${error.message}).`);
    }
  }
  return null;
}

// Tender bez izbora do kraja poteza (REQ-SW-289): automatski se bira najbolje ocenjena ponuda koja jos vazi.
async function autoAwardTender(simulationId, tender) {
  const bid = await awardBestBid(simulationId, tender);
  if (bid) return { tenderId: tender.id, bidId: bid.id };
  await withTransaction(async () => {
    await updateTender(tender.id, { status: 'expired' });
    await closeOtherBids(tender, null, 'expired');
  });
  return { tenderId: tender.id, bidId: null };
}

async function processTenderDeadlines(simulationId) {
  const turn = await currentTurn(simulationId);
  const due = (await listTenders(simulationId, { statuses: ['open'], limit: 500 })).filter((tender) => tender.expiresTurn < turn);
  const results = [];
  for (const tender of due) results.push(await autoAwardTender(simulationId, tender));
  return results;
}

export { awardBestBid, processTenderDeadlines };
