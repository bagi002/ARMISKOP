import {
  EXILE_GOVERNMENT_MIN_FUND,
  SPONSORED_UPRISING_SHARE,
  resolveSponsoredUprisingCost
} from '../economy/kinSupportPolicy.js';

// AI potjera form_state / protect_kin preko vlade u egzilu (REQ-SW-705).
// form_state: osnivanje imenovane vlade u hostu, finansiranje, pa ustanak.
// protect_kin: finansira postojeci pokret; ne osniva bez form_state imena.
// Jedan aktivan egzil po sponzoru (REQ-SW-649) — radi se najprioritetniji neispunjeni form_state.
// readyHostIds: domacini koji se vec odvajaju (van sponzorove KF ili clanica sa teznjom >= 70);
// unutar mirne federacije AI ne osniva pokret niti dize ustanak (null = bez provjere).
const FORM_STATE_HOST_DESIRE = 70;

// AI nema blazi prag od igraca: isti jedinstveni prag (REQ-SW-707).
const FORM_STATE_UPRISING_SHARE = SPONSORED_UPRISING_SHARE;
const FUND_CHUNK_RATIO = 0.25;
const FUND_CHUNK_MIN = EXILE_GOVERNMENT_MIN_FUND;

function normalizeNameKey(name) {
  return String(name ?? '').trim().toLocaleLowerCase('sr');
}

function formStateGoals(goals = []) {
  return (goals ?? [])
    .filter((goal) => goal.kind === 'form_state' && goal.params?.formedStateName)
    .sort((left, right) => left.priority - right.priority);
}

function hasProtectKin(goals = []) {
  return (goals ?? []).some((goal) => goal.kind === 'protect_kin');
}

function stateExists(name, stateNameKeys) {
  const key = normalizeNameKey(name);
  if (!key) return false;
  if (stateNameKeys instanceof Set) return stateNameKeys.has(key);
  return [...(stateNameKeys ?? [])].some((entry) => normalizeNameKey(entry) === key);
}

function uprisingShareForGoal(goal) {
  const focus = Array.isArray(goal?.params?.cityIds) ? goal.params.cityIds : [];
  return focus.length ? FORM_STATE_UPRISING_SHARE : SPONSORED_UPRISING_SHARE;
}

function pickFundAmount(foreignBalance, mandatory = 0) {
  const surplus = Math.max(0, Number(foreignBalance) || 0) - Math.max(0, Number(mandatory) || 0);
  if (surplus < FUND_CHUNK_MIN) return 0;
  return Math.max(FUND_CHUNK_MIN, Math.floor(surplus * FUND_CHUNK_RATIO));
}

// Vraca jednu akciju po potezu: { type, ... } | null.
function planFormStateKinAction({
  goals = [],
  stateNameKeys = new Set(),
  foundBlocker = null,
  activeMovement = null,
  foreignBalance = 0,
  foreignMandatory = 0,
  uprisingTargets = [],
  hostCandidates = [],
  readyHostIds = null
} = {}) {
  const allForms = formStateGoals(goals);
  // Osniva se samo ime koje jos ne postoji; postojeci pokret i dalje pripada svom cilju (fokus prag, ustanak).
  const forms = allForms.filter((goal) => !stateExists(goal.params.formedStateName, stateNameKeys));
  const protect = hasProtectKin(goals);
  const isHostReady = (hostStateId) => !readyHostIds || readyHostIds.has(Number(hostStateId));

  if (activeMovement) {
    const matching = allForms.find((goal) => normalizeNameKey(goal.params.formedStateName) === normalizeNameKey(activeMovement.name));
    const targetId = Number(activeMovement.hostStateId ?? matching?.params?.hostStateId);
    const share = matching ? uprisingShareForGoal(matching) : SPONSORED_UPRISING_SHARE;
    const target = (uprisingTargets ?? []).find((entry) => Number(entry.stateId) === targetId && entry.cities?.length);
    if (target && (matching || protect) && isHostReady(targetId)) {
      const cost = resolveSponsoredUprisingCost(target.cities);
      if ((Number(foreignBalance) || 0) >= cost) {
        return {
          type: 'uprising',
          targetStateId: target.stateId,
          movementStateId: activeMovement.id,
          name: activeMovement.name,
          amount: cost,
          baseShare: share,
          reason: `Ustanak ${activeMovement.name} u ${target.name}`
        };
      }
    }
    if (matching || protect) {
      const amount = pickFundAmount(foreignBalance, foreignMandatory);
      if (amount > 0) {
        return {
          type: 'fund',
          movementStateId: activeMovement.id,
          amount,
          reason: `Finansiranje vlade u egzilu ${activeMovement.name} (${amount} EUR)`
        };
      }
    }
    return null;
  }

  const next = forms.find((goal) => isHostReady(goal.params.hostStateId));
  if (!next) return null;
  if (foundBlocker) return null;
  const hostStateId = Number(next.params.hostStateId);
  if (!Number.isInteger(hostStateId) || hostStateId <= 0) return null;
  const host = (hostCandidates ?? []).find((entry) => Number(entry.stateId) === hostStateId);
  if (!host) return null;
  const amount = Math.max(EXILE_GOVERNMENT_MIN_FUND, pickFundAmount(foreignBalance, foreignMandatory) || EXILE_GOVERNMENT_MIN_FUND);
  if ((Number(foreignBalance) || 0) < amount) return null;
  return {
    type: 'found',
    name: String(next.params.formedStateName).trim(),
    hostStateId,
    amount,
    reason: `Osnivanje vlade u egzilu ${next.params.formedStateName} u ${host.name}`
  };
}

export {
  FORM_STATE_HOST_DESIRE,
  FORM_STATE_UPRISING_SHARE,
  formStateGoals,
  planFormStateKinAction,
  uprisingShareForGoal
};
