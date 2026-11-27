import { getMarketOffers } from '../companies/marketOfferReadService.js';
import { cancelContractNegotiation, requestContractOffer } from '../companies/procurementService.js';
import { signContractOffer } from '../companies/procurementSignService.js';

// Market za generala (REQ-SW-397): najbolja ponuda po kategoriji i kupovina u Rezervu vojske. Uz najbolju
// ponudu idu i sledece po redu (alternatives), za slucaj da kompanija odbije posao (REQ-SW-497).
// Alternative ukljucuju i najjeftinije (REQ-SW-721), da general ne zapne na skupom "najboljem" proizvodu.
const MAX_ALTERNATIVES = 5;

function scoreOffer(offer) {
  return offer.combatPoints / offer.price;
}

function toOfferEntry(offer) {
  return { productId: offer.id, name: offer.name, price: offer.price, points: offer.combatPoints, maxQuantity: offer.maxOrderQuantity };
}

function pickAlternatives(primary, offers) {
  const byScore = [...offers].sort((left, right) => scoreOffer(right) - scoreOffer(left) || left.price - right.price);
  const byPrice = [...offers].sort((left, right) => left.price - right.price || scoreOffer(right) - scoreOffer(left));
  const chosen = [];
  const seen = new Set([primary.id]);
  for (const offer of [...byScore, ...byPrice]) {
    if (seen.has(offer.id)) continue;
    seen.add(offer.id);
    chosen.push(toOfferEntry(offer));
    if (chosen.length >= MAX_ALTERNATIVES) break;
  }
  return chosen;
}

async function loadBestOffers(simulationId, stateId) {
  const market = await getMarketOffers(simulationId, { stateId });
  const byCategory = new Map();
  market.offers.filter((offer) => !offer.unavailableReason && offer.maxOrderQuantity > 0 && offer.price > 0 && offer.combatPoints > 0)
    .forEach((offer) => {
      if (!byCategory.has(offer.category)) byCategory.set(offer.category, []);
      byCategory.get(offer.category).push(offer);
    });
  const best = {};
  for (const [category, offers] of byCategory) {
    const ranked = [...offers].sort((left, right) => scoreOffer(right) - scoreOffer(left) || left.price - right.price);
    best[category] = { ...toOfferEntry(ranked[0]), alternatives: pickAlternatives(ranked[0], offers) };
  }
  return best;
}

// Najjeftinija varijanta ciji je prvi placanje u budzetu; vraca { contract, cost } ili { skipped }.
async function buyIntoReserve(simulationId, { stateId, armyId, reserveGroupId, productId, quantity, budget }) {
  const negotiation = await requestContractOffer(simulationId, { productId, quantity, stateId, armyId, groupId: reserveGroupId });
  if (negotiation.status !== 'offered') {
    return { skipped: negotiation.message || 'Kompanija nije dala ponudu.' };
  }
  const variant = [...negotiation.variants].filter((entry) => Number(entry.payNow) <= budget)
    .sort((left, right) => left.totalValue - right.totalValue)[0];
  if (!variant) {
    await cancelContractNegotiation(simulationId, negotiation.id);
    return { skipped: 'Nijedna varijanta ugovora ne staje u budzet.' };
  }
  try {
    const contract = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
    return { contract, cost: Number(variant.payNow) || 0, total: Number(variant.totalValue) || 0, quantity: variant.quantity };
  } catch (error) {
    await cancelContractNegotiation(simulationId, negotiation.id).catch(() => null);
    return { skipped: error.message };
  }
}

// Najbolja ponuda, pa sledece po redu dok neka kompanija ne prihvati posao; vraca rezultat i naziv proizvoda.
async function buyBestAvailable(simulationId, { offer, quantity, ...request }) {
  const candidates = [offer, ...(offer.alternatives ?? [])];
  const refusals = [];
  for (const candidate of candidates) {
    const amount = Math.min(quantity, candidate.maxQuantity ?? quantity);
    const result = await buyIntoReserve(simulationId, { ...request, productId: candidate.productId, quantity: amount });
    if (!result.skipped) return { ...result, name: candidate.name };
    refusals.push(`${candidate.name}: ${result.skipped}`);
  }
  return { skipped: refusals.join('; ') };
}

export { buyBestAvailable, buyIntoReserve, loadBestOffers };
