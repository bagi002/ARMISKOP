import { updateAcceptance, updatePreferences } from '../../companies/agent/estimateLearning.js';
import { createInitialRating, resolvePublicRisk, updateRating } from '../../companies/buyerRiskPolicy.js';
import { resolveAcceptanceGroupKey } from '../../companies/dealEvaluationPolicy.js';
import { getBuyerRating, saveBuyerRating } from '../../repositories/simulationCompanyMarketRepository.js';
import { getEstimate, setEstimate } from '../../repositories/simulationCompanyMemoryRepository.js';

// Ucenje nivoa 1 iz zavrsenih dogadjaja (REQ-SW-170): jedan pregovor = jedan uzorak.
async function recordNegotiationOutcome({ companyId, category, variant, accepted, turn }) {
  if (!variant) return;
  const key = `accept:${resolveAcceptanceGroupKey(category, { key: variant.key, advanceShare: variant.advanceShare })}`;
  await setEstimate(companyId, key, updateAcceptance(await getEstimate(companyId, key), accepted), turn);
}

// Preferencije kupaca iz javnog izbora: izabrana ponuda naspram proseka dostupnih u kategoriji.
async function recordPreferenceSample({ companies, category, chosen, offers, turn }) {
  const available = offers.filter((offer) => offer.category === category && offer.available);
  if (available.length < 2) return;
  const pricePerPoint = (offer) => offer.price / Math.max(1, offer.combatPoints);
  const averages = {
    pricePerPoint: available.reduce((sum, offer) => sum + pricePerPoint(offer), 0) / available.length,
    power: available.reduce((sum, offer) => sum + offer.combatPoints, 0) / available.length,
    leadTime: available.reduce((sum, offer) => sum + (offer.freeStock > 0 ? 0 : Number(offer.leadTimeTurns ?? 4)), 0) / available.length
  };
  const sample = { pricePerPoint: pricePerPoint(chosen), power: chosen.combatPoints, leadTime: chosen.freeStock > 0 ? 0 : Number(chosen.leadTimeTurns ?? 4) };

  for (const company of companies) {
    const key = `pref:${category}`;
    await setEstimate(company.id, key, updatePreferences(await getEstimate(company.id, key), sample, averages), turn);
  }
}

async function recordBuyerPayment({ companyId, buyer, eventType, turn }) {
  const current = await getBuyerRating(companyId, buyer.id ?? buyer.stateId) ?? createInitialRating(resolvePublicRisk({
    budget: buyer.budget, income: buyer.income, overdueObligations: buyer.obligations, sanctioned: buyer.marketBan, reputation: buyer.reputation
  }));
  await saveBuyerRating(companyId, buyer.id ?? buyer.stateId, updateRating(current, eventType), turn);
}

export { recordBuyerPayment, recordNegotiationOutcome, recordPreferenceSample };
