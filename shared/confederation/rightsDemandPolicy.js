import { DEFAULT_MEMBER_RULES, MAX_MEMBER_ARMY_LIMIT, describeMemberRules } from './memberRulesPolicy.js';
import { normalizeMemberStance, prefersStrongConfederation } from './memberStancePolicy.js';

// Dvogodisnji zahtjev AI republike premijeru KF za budzet (doprinos) ili prava (REQ-SW-614).
// Agresivnost zavisi od odnosa clanice ka KF i koliko prava vec ima.
// AI KF maksimalno opire davanju UN clanstva republikama (prag bar 95).
const UN_MEMBERSHIP_RELATION_FLOOR = 95;

function isRightsDemandPulse({ currentYear, currentMonth, startYear }) {
  const year = Number(currentYear);
  const start = Number(startYear);
  return Number(currentMonth) === 1 && Number.isInteger(year) && Number.isInteger(start)
    && year > start && (year - start) % 2 === 0;
}

function clampPercent(value) {
  const percent = Math.round(Number(value) || 0);
  return Math.max(0, Math.min(100, percent));
}

function countMissingRights(rules) {
  let missing = 0;
  if (!rules.unAllowed) missing += 1;
  if (!rules.armyAllowed) missing += 1;
  else if (rules.armyLimit !== null && rules.armyLimit !== undefined
    && Number(rules.armyLimit) < MAX_MEMBER_ARMY_LIMIT) missing += 1;
  return missing;
}

function resolveDemandAggressiveness(relation, missingRights) {
  const value = Number(relation) || 0;
  if (value >= 40 && missingRights <= 1) return 'soft';
  if (value >= 0) return 'moderate';
  return 'hard';
}

function legalRulesOnly(rules) {
  return {
    unAllowed: Boolean(rules?.unAllowed),
    armyAllowed: rules?.armyAllowed === undefined ? true : Boolean(rules.armyAllowed),
    armyLimit: rules?.armyLimit === null || rules?.armyLimit === undefined ? null : Number(rules.armyLimit)
  };
}

// Ne trazi UN dok odnos ne dosegne prag prihvatanja — inace spiralno kaznjavanje (REQ-SW-667).
function buildRightsRequest(currentRules, aggressiveness, relationValue = 0) {
  const nextRules = legalRulesOnly(currentRules);
  const parts = [];
  let changed = false;

  const askUn = !nextRules.unAllowed && Number(relationValue) >= UN_MEMBERSHIP_RELATION_FLOOR;
  const askArmy = !nextRules.armyAllowed;
  const askLimit = nextRules.armyAllowed
    && nextRules.armyLimit !== null && nextRules.armyLimit !== undefined
    && Number(nextRules.armyLimit) < MAX_MEMBER_ARMY_LIMIT;

  if (aggressiveness === 'soft') {
    if (askLimit) {
      nextRules.armyLimit = null;
      changed = true;
    } else if (askArmy) {
      nextRules.armyAllowed = true;
      nextRules.armyLimit = null;
      changed = true;
    } else if (askUn) {
      nextRules.unAllowed = true;
      changed = true;
    }
  } else if (aggressiveness === 'moderate') {
    if (askArmy) {
      nextRules.armyAllowed = true;
      nextRules.armyLimit = null;
      changed = true;
    } else if (askLimit) {
      nextRules.armyLimit = null;
      changed = true;
    } else if (askUn) {
      nextRules.unAllowed = true;
      changed = true;
    }
  } else {
    if (askUn) {
      nextRules.unAllowed = true;
      changed = true;
    }
    if (askArmy) {
      nextRules.armyAllowed = true;
      nextRules.armyLimit = null;
      changed = true;
    } else if (askLimit) {
      nextRules.armyLimit = null;
      changed = true;
    }
  }

  if (changed) parts.push(`prava: ${describeMemberRules(nextRules)}`);
  return { rules: changed ? nextRules : null, parts };
}

// Trazi nizi doprinos i/ili prava; odnos i postojeca prava blaze ili zaostravaju paket.
function planMemberRightsDemand({
  membership,
  rules,
  desiredContributionPercent,
  pendingDemand = false,
  relation = null
}) {
  if (!membership) return { action: null, reason: 'Drzava nije clanica konfederacije.' };
  if (pendingDemand) return { action: null, reason: 'Zahtjev republike vec ceka odgovor premijera.' };

  const current = clampPercent(membership.contributionPercent);
  const desired = clampPercent(desiredContributionPercent);
  const currentRules = rules ?? DEFAULT_MEMBER_RULES;
  const stance = normalizeMemberStance(currentRules).stance;
  const strongKf = prefersStrongConfederation(stance);
  const mildKf = stance.powerBias > 0;
  const relationValue = relation === null || relation === undefined
    ? Number(membership.relation) || 0
    : Number(relation) || 0;
  let aggressiveness = resolveDemandAggressiveness(relationValue, countMissingRights(currentRules));
  // Teznja ka jacoj KF: blazi zahtjevi; jaka teznja bez rezanja doprinosa (REQ-SW-668/669).
  if (mildKf) aggressiveness = 'soft';
  const request = { contributionPercent: null, rules: null };
  const parts = [];

  if (desired !== current && !(strongKf && desired < current)) {
    const step = aggressiveness === 'soft'
      ? Math.round((desired + current) / 2)
      : aggressiveness === 'moderate'
        ? Math.round(current + (desired - current) * 0.75)
        : desired;
    request.contributionPercent = clampPercent(step);
    if (request.contributionPercent !== current) {
      parts.push(desired < current
        ? `doprinos ${current}% -> ${request.contributionPercent}% (vise budzeta republici)`
        : `doprinos ${current}% -> ${request.contributionPercent}%`);
    } else {
      request.contributionPercent = null;
    }
  }

  // Jaka teznja ka KF: ne trazi sira prava republike (UN/vojska).
  if (!strongKf) {
    const rights = buildRightsRequest(currentRules, aggressiveness, relationValue);
    if (rights.rules) {
      request.rules = rights.rules;
      parts.push(...rights.parts);
    }
  }

  if (request.contributionPercent === null && !request.rules) {
    return { action: null, reason: `Clanica ${membership.name}: nema zahtjeva za budzet ni prava.` };
  }
  return {
    action: 'rights_demand',
    request,
    reason: `${membership.name} trazi (${aggressiveness}): ${parts.join('; ')}`
  };
}

// Odluka premijera KF: vidi confederationBalancePolicy (opstanak KF, sto manje prava).
export { decideRightsDemand } from './confederationBalancePolicy.js';

// Sljedeci januar svake druge godine od starta (isti puls kao isRightsDemandPulse).
function nextRightsDemandPulse({ startYear, currentYear, currentMonth }) {
  const start = Number(startYear);
  let year = Number(currentYear);
  const month = Number(currentMonth);
  if (!Number.isInteger(start) || !Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (month > 1) year += 1;
  while (year <= start || (year - start) % 2 !== 0) year += 1;
  return { year, month: 1 };
}

function describeRightsDemand(payload) {
  const parts = [];
  if (payload?.contributionPercent !== null && payload?.contributionPercent !== undefined) {
    parts.push(`doprinos ${payload.contributionPercent}%`);
  }
  if (payload?.rules) parts.push(describeMemberRules(payload.rules));
  return parts.join(' · ') || 'bez izmjena';
}

// Kontra-ponuda premijera: izmijeni doprinos/pravila pri potvrdi (duh protokola iz taska 14).
function applyRightsDemandCounter(payload, extras = {}) {
  const next = {
    ...payload,
    contributionPercent: payload.contributionPercent ?? null,
    rules: payload.rules ? { ...payload.rules } : null
  };
  if (extras.contributionPercent !== undefined && extras.contributionPercent !== null && extras.contributionPercent !== '') {
    next.contributionPercent = clampPercent(extras.contributionPercent);
  }
  if (extras.rules && typeof extras.rules === 'object') {
    next.rules = { ...(next.rules ?? DEFAULT_MEMBER_RULES), ...extras.rules };
  }
  return next;
}

export {
  UN_MEMBERSHIP_RELATION_FLOOR,
  applyRightsDemandCounter,
  describeRightsDemand,
  isRightsDemandPulse,
  nextRightsDemandPulse,
  planMemberRightsDemand,
  resolveDemandAggressiveness
};
