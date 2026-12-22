import { withReturnPath } from './cityReturnPath.js';

function resolveMarketArmy(armies, buyerStateId, requestedArmyId) {
  if (!buyerStateId) return { armies: [], armyId: '' };
  const owned = armies.filter(({ stateId }) => Number(stateId) === Number(buyerStateId));
  const selected = owned.find(({ id }) => String(id) === String(requestedArmyId)) ?? owned[0];
  return { armies: owned, armyId: selected ? String(selected.id) : '' };
}

function armyMarketLink(simulationId, army, returnPath, category = null) {
  const params = new URLSearchParams({ state: army.stateId, army: army.id });
  if (category) params.set('category', category);
  return withReturnPath(`/simulations/${simulationId}/market?${params}`, returnPath);
}

function marketArmyReturn(params, simulationId) {
  const value = params.get('from');
  if (!value) return null;
  const prefix = `/simulations/${simulationId}/armies/`;
  return value.startsWith(prefix) && /^[1-9]\d*(?:\?|$)/.test(value.slice(prefix.length)) ? value : null;
}

export { armyMarketLink, marketArmyReturn, resolveMarketArmy };
