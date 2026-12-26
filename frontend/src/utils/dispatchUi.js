import { MINISTER_RETIRED_KIND } from '../../../shared/government/ministerRetirementPolicy.js';

// Ladica depesa u HUD-u: odluke na cekanju mojih drzava (REQ-SW-575).
const AUTO_OPEN_KEY = (simulationId) => `armiskop:dispatch-opened:${simulationId}`;
// Središte (REQ-SW-584) otvara ladicu depesa iz panela "Moja drzava".
const OPEN_DISPATCH_EVENT = 'armiskop:open-dispatch';
// Središte i Pregled osvjezavaju broj otvorenih stavki posle odgovora na depesu.
const OPEN_ITEMS_CHANGED_EVENT = 'armiskop:open-items-changed';

function requestOpenDispatch() {
  globalThis.dispatchEvent?.(new CustomEvent(OPEN_DISPATCH_EVENT));
}

// Srediste vodi pravo na dosije jedne odluke (REQ-SW-954); isQueue poslije nje nudi ostale, jednu po jednu (REQ-SW-1383).
function requestOpenDecision(decisionId, { isQueue = false } = {}) {
  globalThis.dispatchEvent?.(new CustomEvent(OPEN_DISPATCH_EVENT, { detail: { decisionId, isQueue } }));
}

function announceOpenItemsChanged(simulationId) {
  globalThis.dispatchEvent?.(new CustomEvent(OPEN_ITEMS_CHANGED_EVENT, {
    detail: { simulationId: Number(simulationId) }
  }));
}

const NON_ENTER_TARGETS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'A']);

// Najhitnije prvo: ranije isticanje, pa starija odluka.
function sortDispatches(decisions) {
  return [...(decisions ?? [])].sort((left, right) => (Number(left.expiresTurn) || 0) - (Number(right.expiresTurn) || 0)
    || Number(left.id) - Number(right.id));
}

function formatDispatchCount(count) {
  if (!count || count < 0) return '';
  return count > 9 ? '9+' : String(count);
}

// Red se sam otvara jednom po potezu, i to samo kada ima odluka (i poslije reload-a u multiplayeru).
function shouldAutoOpen({ turnNumber, lastOpenedTurn, count }) {
  return count > 0 && Number.isFinite(Number(turnNumber)) && Number(turnNumber) !== Number(lastOpenedTurn);
}

// Enter u dosijeu potvrdjuje odluku, osim kada je fokus na kontroli (dugme ili polje imaju svoje ponasanje)
// i za odgovor na nezavisnost, koji trazi izbor izmedju rata i mirnog rjesenja.
function resolveDossierKey({ key, targetTag, busy, decision }) {
  if (key !== 'Enter' || busy || !decision) return null;
  if (NON_ENTER_TARGETS.has(String(targetTag ?? '').toUpperCase())) return null;
  if (decision.kind === 'independence_response' || decision.kind === 'independence_vote') return null;
  if (decision.kind === 'confederation_rights_propose' || decision.kind === 'confederation_join_vote') return null;
  if (decision.kind === MINISTER_RETIRED_KIND && !decision.postFilled) return null;
  return 'confirm';
}

function readLastOpenedTurn(simulationId) {
  try {
    return globalThis.sessionStorage?.getItem(AUTO_OPEN_KEY(simulationId)) ?? null;
  } catch {
    return null;
  }
}

function writeLastOpenedTurn(simulationId, turnNumber) {
  try {
    globalThis.sessionStorage?.setItem(AUTO_OPEN_KEY(simulationId), String(turnNumber));
  } catch {
    // Bez skladista red se moze otvoriti i ponovo; nije greska.
  }
}

export {
  OPEN_DISPATCH_EVENT,
  OPEN_ITEMS_CHANGED_EVENT,
  announceOpenItemsChanged,
  requestOpenDecision,
  requestOpenDispatch,
  formatDispatchCount,
  readLastOpenedTurn,
  resolveDossierKey,
  shouldAutoOpen,
  sortDispatches,
  writeLastOpenedTurn
};
