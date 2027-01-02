import { loadBudgetDecision } from '../../repositories/premier/budgetDecisionRepository.js';

// Novac između država (REQ-SW-1529): dobra ulaganja za koja nema novca traže kredit, a novac određen za pomoć i
// rezervu ne troše drugi ministri.
async function loadCapitalNeed(stateId) {
  return Math.max(0, Number((await loadBudgetDecision(stateId))?.capital) || 0);
}

const unpaidAid = (decision) => (decision?.aid ?? []).filter((entry) => !entry.paid);

// Dio kase Spoljne obaveze, UN i krediti koji nije rezerva ni odobrena pomoć.
function resolveFreeForeign(finance, decision, { keepReserve = true } = {}) {
  const aid = unpaidAid(decision).reduce((sum, entry) => sum + entry.amount, 0);
  return Math.max(0, finance.foreignBalance - aid - (keepReserve ? Math.max(0, decision?.reserve ?? 0) : 0));
}

export { loadCapitalNeed, resolveFreeForeign, unpaidAid };
