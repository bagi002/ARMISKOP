import { formatRoundedCurrency } from './displayNumber.js';
import { stateDeskSwitchPath } from './stateDeskUi.js';

// Izabrana drzava igraca koji vodi vise drzava (REQ-SW-953). Izbor je samo prikaz: bira se medju drzavama
// iz vlasnistva, pa ovlascenja ostaju ista. Pamti se po partiji u ovom pregledacu.
const STORAGE_PREFIX = 'armiskop:active-state:';

function readActiveState(simulationId) {
  try {
    return Number(globalThis.localStorage?.getItem(`${STORAGE_PREFIX}${simulationId}`)) || null;
  } catch {
    return null;
  }
}

function storeActiveState(simulationId, stateId) {
  try {
    globalThis.localStorage?.setItem(`${STORAGE_PREFIX}${simulationId}`, String(stateId));
  } catch {
    // Izbor radi i bez pamcenja.
  }
}

function findOwned(ownedStates, stateId) {
  return (ownedStates ?? []).find((state) => Number(state.id) === Number(stateId)) ?? null;
}

// Moja drzava sa otvorene stranice /states/:id; tudja drzava ne mijenja izbor.
function ownedStateFromPath(pathname, ownedStates) {
  const match = /^\/simulations\/\d+\/states\/(\d+)(?:\/|$)/.exec(pathname ?? '');
  return match ? findOwned(ownedStates, match[1]) : null;
}

function resolveActiveState({ pathname, storedId, ownedStates }) {
  return ownedStateFromPath(pathname, ownedStates) ?? findOwned(ownedStates, storedId) ?? ownedStates?.[0] ?? null;
}

// "Moja drzava" vodi na prvu drzavu iz liste, pa izabrana ide na pocetak.
function orderActiveFirst(ownedStates, activeState) {
  if (!activeState) return ownedStates ?? [];
  return [activeState, ...ownedStates.filter((state) => state !== activeState)];
}

// Polje drzave u HUD-u: ko vodi, koju drzavu, i izbor samo medju svojim drzavama.
function buildStateSlot({ simulationId, multiplayer = {}, activeState = null, states = [], stateTab }) {
  if (multiplayer.isLoading) return { kind: 'message', label: 'Država', value: 'Učitavanje…' };
  if (!multiplayer.usesSeats) return { kind: 'message', label: 'GM', value: 'Sve države' };
  const { player, autoSeat, ownedStates = [] } = multiplayer;
  if (!player) return { kind: 'message', label: 'Država', value: autoSeat ? 'Preuzimanje države…' : 'Izaberi igrača' };
  const label = autoSeat ? 'Moja država' : player.name;
  const color = autoSeat ? null : player.color ?? null;
  if (!activeState) return { kind: 'message', label, color, value: 'Bez države' };
  const budgets = new Map(states.map((state) => [Number(state.id), state.startingBudgetEur]));
  return {
    kind: ownedStates.length > 1 ? 'choice' : 'link',
    label,
    color,
    value: activeState.name,
    to: `/simulations/${simulationId}/states/${activeState.id}`,
    options: ownedStates.map((state) => ({
      id: state.id,
      name: state.name,
      to: stateDeskSwitchPath(`/simulations/${simulationId}/states/${state.id}`, stateTab),
      budget: budgets.has(Number(state.id)) ? formatRoundedCurrency(budgets.get(Number(state.id))) : null,
      isActive: state.id === activeState.id
    }))
  };
}

export { buildStateSlot, orderActiveFirst, ownedStateFromPath, readActiveState, resolveActiveState, storeActiveState };
