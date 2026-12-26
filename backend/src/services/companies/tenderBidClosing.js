import { setNegotiationStatus } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { updateTenderBid } from '../../repositories/simulationTenderRepository.js';

// Zatvaranje neizabranih ponuda i njihovih pregovora (REQ-SW-289).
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

export { closeOtherBids };
