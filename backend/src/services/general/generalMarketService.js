import { getMarketOffers } from '../companies/marketOfferReadService.js';
import { cancelContractNegotiation, requestContractOffer } from '../companies/procurementService.js';
import { signContractOffer } from '../companies/procurementSignService.js';

// Market za generala (REQ-SW-397): najbolja ponuda po kategoriji i kupovina u Rezervu vojske.
function scoreOffer(offer) {
  return offer.combatPoints / offer.price;
}

async function loadBestOffers(simulationId, stateId) {
  const market = await getMarketOffers(simulationId, { stateId });
  const best = {};
  market.offers.filter((offer) => !offer.unavailableReason && offer.maxOrderQuantity > 0 && offer.price > 0 && offer.combatPoints > 0)
    .forEach((offer) => {
      const current = best[offer.category];
      if (!current || scoreOffer(offer) > current.points / current.price) {
        best[offer.category] = {
          productId: offer.id, name: offer.name, price: offer.price, points: offer.combatPoints, maxQuantity: offer.maxOrderQuantity
        };
      }
    });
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

export { buyIntoReserve, loadBestOffers };
