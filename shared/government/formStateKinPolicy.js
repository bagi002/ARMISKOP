import {
  EXILE_GOVERNMENT_MIN_FUND,
  SPONSORED_UPRISING_SHARE,
  resolveSponsoredUprisingCost
} from '../economy/kinSupportPolicy.js';

// AI potjera form_state / protect_kin preko vlade u egzilu (REQ-SW-705).
// form_state: osnivanje imenovane vlade u hostu, finansiranje, pa ustanak.
// protect_kin: finansira postojeci pokret; ne osniva bez form_state imena.
// Vise ciljeva: po jedna vlada u egzilu za svaku drzavu domacina, uz prednost viseg prioriteta (REQ-SW-950).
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

// Novac sponzora se dijeli po prioritetu cilja: prioritet 1 dobija trostruko vise od prioriteta 3 (REQ-SW-950).
const UNMATCHED_PRIORITY = 5;

// Pokreti sa svojim ciljem, po prioritetu. funded: dosadasnje uplate sponzora.
function rankMovements(movements, goals, protect) {
  return movements.map((movement) => {
    const goal = goals.find((entry) => normalizeNameKey(entry.params.formedStateName) === normalizeNameKey(movement.name));
    return { ...movement, goal, priority: goal ? Number(goal.priority) || 1 : UNMATCHED_PRIORITY, funded: Number(movement.funded) || 0 };
  }).filter((movement) => movement.goal || protect).sort((left, right) => left.priority - right.priority);
}

// Ustanak nizeg cilja ne smije potrositi novac za ustanak viseg cilja.
function planUprising(ranked, foreignBalance, isHostReady, isAllowed) {
  let reserved = 0;
  for (const movement of ranked) {
    const targetId = Number(movement.hostStateId ?? movement.goal?.params?.hostStateId);
    const target = (movement.uprisingTargets ?? []).find((entry) => Number(entry.stateId) === targetId && entry.cities?.length);
    // Ustanak koji pokreće sponzor plaća i vladu u egzilu: treba mu i dozvola finansiranja (REQ-SW-1279).
    if (!target || !isHostReady(targetId) || !isAllowed('uprising', targetId) || !isAllowed('fund', targetId)) continue;
    const cost = resolveSponsoredUprisingCost(target.cities);
    if ((Number(foreignBalance) || 0) >= reserved + cost) {
      return {
        type: 'uprising',
        targetStateId: target.stateId,
        movementStateId: movement.id,
        name: movement.name,
        amount: cost,
        baseShare: movement.goal ? uprisingShareForGoal(movement.goal) : SPONSORED_UPRISING_SHARE,
        reason: `Ustanak ${movement.name} u ${target.name}`
      };
    }
    reserved += cost;
  }
  return null;
}

// Najprioritetniji cilj bez drzave i pokreta, sa spremnim domacinom u kome jos nema nase vlade.
function planFounding({ forms, ranked, hostCandidates, isHostReady, isAllowed, surplusChunk }) {
  const takenHosts = new Set(ranked.map((movement) => Number(movement.hostStateId)));
  const goal = forms.find((entry) => isHostReady(entry.params.hostStateId) && !takenHosts.has(Number(entry.params.hostStateId))
    && isAllowed('fund', entry.params.hostStateId));
  const host = goal && (hostCandidates ?? []).find((entry) => Number(entry.stateId) === Number(goal.params.hostStateId));
  if (!host) return null;
  return {
    type: 'found',
    name: String(goal.params.formedStateName).trim(),
    hostStateId: Number(goal.params.hostStateId),
    amount: Math.max(EXILE_GOVERNMENT_MIN_FUND, surplusChunk),
    priority: Number(goal.priority) || 1,
    funded: 0,
    reason: `Osnivanje vlade u egzilu ${goal.params.formedStateName} u ${host.name}`
  };
}

// Vraca jednu akciju po potezu: { type, ... } | null.
// movements: [{ id, name, hostStateId, funded, uprisingTargets }] - vlade u egzilu koje drzava finansira.
// isActionAllowed(action, hostStateId): scenarijska AI pravila ('fund' za osnivanje/finansiranje, 'uprising'), REQ-SW-1279.
function planFormStateKinAction({
  goals = [],
  stateNameKeys = new Set(),
  foundBlocker = null,
  movements = [],
  foreignBalance = 0,
  foreignMandatory = 0,
  hostCandidates = [],
  readyHostIds = null,
  isActionAllowed = () => true
} = {}) {
  const allForms = formStateGoals(goals);
  const ranked = rankMovements(movements ?? [], allForms, hasProtectKin(goals));
  const isHostReady = (hostStateId) => !readyHostIds || readyHostIds.has(Number(hostStateId));
  const uprising = planUprising(ranked, foreignBalance, isHostReady, isActionAllowed);
  if (uprising) return uprising;

  const chunk = pickFundAmount(foreignBalance, foreignMandatory);
  const known = new Set(ranked.map((movement) => normalizeNameKey(movement.name)));
  // Osniva se samo ime koje jos ne postoji; postojeci pokret i dalje pripada svom cilju.
  const forms = allForms.filter((goal) => !stateExists(goal.params.formedStateName, stateNameKeys)
    && !known.has(normalizeNameKey(goal.params.formedStateName)));
  const founding = foundBlocker ? null : planFounding({ forms, ranked, hostCandidates, isHostReady, isAllowed: isActionAllowed, surplusChunk: chunk });
  const options = ranked.filter((movement) => isActionAllowed('fund', movement.hostStateId)).map((movement) => ({
    type: 'fund',
    movementStateId: movement.id,
    amount: chunk,
    priority: movement.priority,
    funded: movement.funded,
    reason: `Finansiranje vlade u egzilu ${movement.name} (${chunk} EUR)`
  }));
  if (founding) options.push(founding);
  // Uplatu dobija onaj ko je, srazmjerno prioritetu cilja, do sada dobio najmanje.
  const score = (option) => (option.funded + option.amount) * option.priority;
  const [best] = options
    .filter((option) => option.amount > 0 && (option.type === 'fund' || (Number(foreignBalance) || 0) >= option.amount))
    .sort((left, right) => score(left) - score(right) || left.priority - right.priority);
  if (!best) return null;
  const { priority: _priority, funded: _funded, ...action } = best;
  return action;
}

export {
  FORM_STATE_HOST_DESIRE,
  FORM_STATE_UPRISING_SHARE,
  formStateGoals,
  planFormStateKinAction,
  uprisingShareForGoal
};
