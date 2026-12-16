import { DEFAULT_MEMBER_RULES, describeMemberRules } from './memberRulesPolicy.js';
import { normalizeMemberStance, prefersStrongConfederation } from './memberStancePolicy.js';
import {
  UN_MEMBERSHIP_RELATION_FLOOR,
  buildLoyalRightsRequest,
  buildRightsRequest,
  countMissingRights,
  resolveDemandAggressiveness,
  resolveDemandContribution
} from './rightsDemandRequest.js';

// Dvogodisnji zahtjev AI republike premijeru KF za budzet (doprinos) ili prava (REQ-SW-614).
// Agresivnost zavisi od odnosa clanice ka KF i koliko prava vec ima; paket je ostvariv (REQ-SW-851).

function clampPercent(value) {
  const percent = Math.round(Number(value) || 0);
  return Math.max(0, Math.min(100, percent));
}

// Trazi nizi doprinos i/ili prava; odnos i postojeca prava blaze ili zaostravaju paket.
function planMemberRightsDemand({
  membership,
  rules,
  desiredContributionPercent,
  pendingDemand = false,
  relation = null,
  previousRejected = false,
  universityMax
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
  // Teznja ka jacoj KF: blazi zahtjevi; jaka teznja samo blag korak doprinosa do 90% (REQ-SW-668/669/851).
  if (mildKf) aggressiveness = 'soft';
  const request = { contributionPercent: null, rules: null };
  const parts = [];

  if (desired !== current) {
    request.contributionPercent = clampPercent(resolveDemandContribution(current, desired, aggressiveness, {
      previousRejected, loyal: strongKf
    }));
    if (request.contributionPercent !== current) {
      parts.push(desired < current
        ? `doprinos ${current}% -> ${request.contributionPercent}% (vise budzeta republici)`
        : `doprinos ${current}% -> ${request.contributionPercent}%`);
    } else {
      request.contributionPercent = null;
    }
  }

  // Jaka teznja ka KF: ne trazi UN ni vojsku, samo blazi stepen univerziteta (REQ-SW-851).
  const rights = strongKf
    ? buildLoyalRightsRequest(currentRules, universityMax)
    : buildRightsRequest(currentRules, aggressiveness, relationValue, {
      asksBudget: request.contributionPercent !== null,
      independenceDesire: stance.independenceDesire,
      previousRejected,
      universityMax
    });
  if (rights.rules) {
    request.rules = rights.rules;
    parts.push(...rights.parts);
  }

  if (request.contributionPercent === null && !request.rules) {
    return { action: null, reason: `Clanica ${membership.name}: nema zahtjeva za budzet ni prava.` };
  }
  return {
    action: 'rights_demand',
    request,
    reason: `${membership.name} trazi (${previousRejected ? `${aggressiveness}, ublazeno poslije odbijanja` : aggressiveness}): ${parts.join('; ')}`
  };
}

export { isConfederationPolicyPulse, isRightsDemandPulse, nextRightsDemandPulse } from './rightsDemandPulse.js';

// Odluka premijera KF: vidi confederationBalancePolicy (opstanak KF, sto manje prava).
export { decideRightsDemand } from './confederationBalancePolicy.js';

function describeRightsDemand(payload) {
  const parts = [];
  if (payload?.contributionPercent !== null && payload?.contributionPercent !== undefined) {
    parts.push(`doprinos ${payload.contributionPercent}%`);
  }
  if (payload?.rules) parts.push(describeMemberRules(payload.rules));
  return parts.join(' · ') || 'bez izmjena';
}

// Kontra-ponuda premijera: izmijeni doprinos/pravila pri potvrdi (duh protokola iz taska 14).
function applyRightsDemandCounter(payload, extras = {}, baseRules = DEFAULT_MEMBER_RULES) {
  const next = {
    ...payload,
    contributionPercent: payload.contributionPercent ?? null,
    rules: payload.rules ? { ...payload.rules } : null
  };
  if (extras.contributionPercent !== undefined && extras.contributionPercent !== null && extras.contributionPercent !== '') {
    next.contributionPercent = clampPercent(extras.contributionPercent);
  }
  if (extras.rules && typeof extras.rules === 'object') {
    next.rules = { ...(next.rules ?? baseRules), ...extras.rules };
  }
  return next;
}

export {
  UN_MEMBERSHIP_RELATION_FLOOR,
  applyRightsDemandCounter,
  describeRightsDemand,
  planMemberRightsDemand,
  resolveDemandAggressiveness
};
