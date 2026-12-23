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

// Povratak sa narudžbe u dosije vojske ili u Odbranu, odakle je narudžba i otvorena (REQ-SW-1411).
function marketArmyReturn(params, simulationId) {
  const value = params.get('from');
  if (!value) return null;
  const armies = `/simulations/${simulationId}/armies/`;
  if (value.startsWith(armies) && /^[1-9]\d*(?:\?|$)/.test(value.slice(armies.length))) return value;
  const [path, query] = value.split('?');
  const isState = new RegExp(`^/simulations/${Number(simulationId)}/states/[1-9]\\d*$`).test(path);
  return isState && new URLSearchParams(query).get('tab') === 'defense' ? value : null;
}

const marketReturnLabel = (path) => (path?.includes('/states/') ? 'Nazad u Odbranu' : 'Nazad u dosije vojske');

export { armyMarketLink, marketArmyReturn, marketReturnLabel, resolveMarketArmy };
