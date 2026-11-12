import { listTenders, updateTender } from '../../repositories/simulationTenderRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { awardBid, closeOtherBids, currentTurn } from './tenderService.js';

// Tender bez izbora do kraja poteza (REQ-SW-289): automatski se bira najbolje ocenjena ponuda koja jos vazi.
async function autoAwardTender(simulationId, tender) {
  const ranked = tender.bids.filter((bid) => bid.status === 'offered').sort((left, right) => Number(right.score ?? 0) - Number(left.score ?? 0));
  for (const bid of ranked) {
    try {
      await awardBid(simulationId, tender, bid, true);
      return { tenderId: tender.id, bidId: bid.id };
    } catch (error) {
      console.warn(`Tender ${tender.id}: ponuda ${bid.id} vise ne vazi (${error.message}).`);
    }
  }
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

export { processTenderDeadlines };
