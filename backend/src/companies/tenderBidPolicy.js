// Ocena ponuda na tenderu (REQ-SW-289, REQ-SW-300).
const SCORE_WEIGHTS = Object.freeze({ price: 0.55, speed: 0.2, quality: 0.15, advance: 0.1 });

function statsSum(bid) {
  return Number(bid.attack ?? 0) + Number(bid.defense ?? 0) + Number(bid.health ?? 0);
}

// Ocena: 0,55 cena po komadu + 0,2 brzina poslednje isporuke + 0,15 kvalitet (u odnosu na najbolju ponudu)
// + 0,1 za manji avans; ponuda za manju kolicinu od trazene dobija srazmerno manju ocenu (REQ-SW-300).
function unitPriceOf(bid) {
  return Number(bid.totalValue) / Math.max(1, Number(bid.quantity));
}

function scoreTenderBids(bids, turn, requestedQuantity = null) {
  const valid = bids.filter((bid) => bid.status === 'offered');
  if (valid.length === 0) return bids;
  const cheapest = Math.min(...valid.map(unitPriceOf));
  const fastest = Math.min(...valid.map((bid) => Math.max(1, bid.lastDeliveryTurn - turn + 1)));
  const best = Math.max(1, ...valid.map(statsSum));
  return bids.map((bid) => {
    if (bid.status !== 'offered') return bid;
    const coverage = requestedQuantity ? Math.min(1, Number(bid.quantity) / Number(requestedQuantity)) : 1;
    const score = SCORE_WEIGHTS.price * (cheapest / Math.max(1, unitPriceOf(bid)))
      + SCORE_WEIGHTS.speed * (fastest / Math.max(1, bid.lastDeliveryTurn - turn + 1))
      + SCORE_WEIGHTS.quality * (statsSum(bid) / best)
      + SCORE_WEIGHTS.advance * (1 - Math.min(1, Number(bid.advanceShare ?? 0)));
    return { ...bid, score: Number((score * coverage).toFixed(4)) };
  });
}

export { scoreTenderBids };
