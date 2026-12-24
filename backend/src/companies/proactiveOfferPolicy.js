import { PROACTIVE_OFFER_RULES } from './companyConstants.js';

// Proaktivne ponude drzavama (plan 6.12): postojeci korisnik, drzava u ratu, visak zalihe.
const WAR_CATEGORIES = new Set(['small_arms', 'tanks', 'armored_vehicles', 'artillery', 'pvo']);

function scoreCandidate(product, state) {
  let score = 0;
  const reasons = [];

  if (state.existingFamilies?.includes(product.family)) {
    score += 2;
    reasons.push('postojeći korisnik porodice');
  }
  if (state.atWar && WAR_CATEGORIES.has(product.category)) {
    score += 2;
    reasons.push('država u ratu');
  }
  if (Number(product.excessStock) > 0) {
    score += 1;
    reasons.push('slobodna zaliha');
  }
  return { score, reasons };
}

// states: [{ id, budget, atWar, blockedCategories, marketBan, lastOfferTurn, existingFamilies }]
function buildProactiveCandidates({ products, states, currentTurn, openCount }) {
  const slots = Math.max(0, PROACTIVE_OFFER_RULES.maxOpenPerCompany - Number(openCount || 0));
  if (slots === 0) return [];

  const candidates = [];
  for (const state of states) {
    if (state.marketBan) continue;
    if (Number(state.lastOfferTurn ?? -99) > Number(currentTurn) - PROACTIVE_OFFER_RULES.perStateCooldownTurns) continue;

    for (const product of products) {
      if (state.blockedCategories?.includes(product.category) || Number(product.availableQuantity) <= 0) continue;
      const { score, reasons } = scoreCandidate(product, state);
      if (score < 2) continue;
      const affordable = Math.floor(Number(state.budget || 0) * 0.25 / Math.max(1, Number(product.price)));
      const quantity = Math.min(Number(product.availableQuantity), Math.max(0, affordable));
      if (quantity <= 0) continue;
      candidates.push({ stateId: state.id, productId: product.id, quantity, score, reason: reasons.join(', ') });
    }
  }

  candidates.sort((left, right) => right.score - left.score || left.stateId - right.stateId || left.productId - right.productId);
  const perState = new Set();
  return candidates.filter((candidate) => {
    if (perState.has(candidate.stateId)) return false;
    perState.add(candidate.stateId);
    return true;
  }).slice(0, slots);
}

export { buildProactiveCandidates };
