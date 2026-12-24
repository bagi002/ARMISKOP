import { CONCESSION_LIMITS } from './concessionPolicy.js';
import { raisesForeignAutonomy } from './foreignAutonomyPolicy.js';
import { UNIVERSITY_CONTROL, nextUniversityControl } from './universityControlPolicy.js';

// Politika ustupaka konfederacije kroz vrijeme (REQ-SW-849, Issue #332).
// Scenario zadaje raspored po godinama (scenario.confederationPolicy["<KF sa starta>"]); bez rasporeda
// vazi "balanced" (dosadasnje ponasanje). Politika mijenja otpor KF na zahtjeve republika, najmanji
// korak doprinosa i gornju granicu autonomije univerziteta, a "selective"/"broad" daju i samoinicijativne
// ustupke na dvogodisnjem pulsu (REQ-SW-850). territorialDefense: da li AI KF sama daje republikama
// teritorijalnu odbranu (REQ-SW-915); pod "central" savezni centar zadrzava vojsku (Issue #669).
const CONFEDERATION_POLICY = Object.freeze({
  balanced: Object.freeze({
    label: 'Balans', resistance: 0, contributionStepMin: CONCESSION_LIMITS.contributionStepMin,
    smallAskTolerance: 0.25, universityMax: UNIVERSITY_CONTROL.AUTONOMOUS, territorialDefense: true, grant: null
  }),
  central: Object.freeze({
    label: 'Centralizam', resistance: 0.05, contributionStepMin: CONCESSION_LIMITS.contributionStepMin,
    smallAskTolerance: 0.25, universityMax: UNIVERSITY_CONTROL.FEDERAL, territorialDefense: false, grant: null
  }),
  selective: Object.freeze({
    label: 'Selektivna decentralizacija', resistance: -0.05, contributionStepMin: 3, smallAskTolerance: 0.3,
    universityMax: UNIVERSITY_CONTROL.GUIDED, territorialDefense: true,
    grant: Object.freeze({ target: 'strong', contributionStep: 4, contributionFloor: 85, universityMax: UNIVERSITY_CONTROL.GUIDED })
  }),
  broad: Object.freeze({
    label: 'Široka decentralizacija', resistance: -0.15, contributionStepMin: 4, smallAskTolerance: 0.35,
    universityMax: UNIVERSITY_CONTROL.AUTONOMOUS, territorialDefense: true,
    grant: Object.freeze({ target: 'all', contributionStep: 5, contributionFloor: 70, universityMax: UNIVERSITY_CONTROL.AUTONOMOUS })
  })
});
const DEFAULT_CONFEDERATION_POLICY = 'balanced';
// Mali zahtjev (REQ-SW-851): doprinos najvise toliko p.p. nize, bez UN, bez nove/vece vojske i bez viseg nivoa u spoljnim poslovima (REQ-SW-931).
const SMALL_ASK_CONTRIBUTION_CUT = 3;
const MAX_POLICY_PERIODS = 12;

function toYear(value) {
  const year = Number(value);
  return Number.isInteger(year) ? year : null;
}

// Raspored iz preseta: [{ fromYear, toYear?, policy, note? }]; neispravne stavke se preskacu.
function normalizeConfederationPolicySchedule(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_POLICY_PERIODS)
    .filter((entry) => entry && Object.hasOwn(CONFEDERATION_POLICY, entry.policy) && toYear(entry.fromYear) !== null)
    .map((entry) => ({
      fromYear: toYear(entry.fromYear),
      toYear: toYear(entry.toYear),
      policy: entry.policy,
      note: typeof entry.note === 'string' ? entry.note.trim().slice(0, 120) : ''
    }))
    .sort((left, right) => left.fromYear - right.fromYear);
}

// Aktivna politika za godinu: posljednji raspon koji je poceo i nije zavrsio.
function resolveConfederationPolicy(schedule, year) {
  const value = toYear(year);
  const entry = value === null ? null : [...normalizeConfederationPolicySchedule(schedule)].reverse()
    .find((item) => item.fromYear <= value && (item.toYear === null || item.toYear >= value));
  const key = entry?.policy ?? DEFAULT_CONFEDERATION_POLICY;
  return {
    key,
    ...CONFEDERATION_POLICY[key],
    note: entry?.note ?? '',
    fromYear: entry?.fromYear ?? null,
    toYear: entry?.toYear ?? null
  };
}

// Jake clanice = snaga bar prosjek clanica KF (glas po snazi); bez podatka o snazi clanica nije jaka.
function selectGrantTargets(grant, members) {
  if (grant.target === 'all') return members;
  const known = members.filter((member) => Number.isFinite(Number(member.strength)) && member.strength !== null);
  if (!known.length) return [];
  const average = known.reduce((sum, member) => sum + Number(member.strength), 0) / known.length;
  return known.filter((member) => Number(member.strength) >= average);
}

/**
 * Samoinicijativni ustupci KF po politici: [{ memberId, contributionPercent?, universityControl? }]
 * members: [{ memberId, contributionPercent, universityControl, strength }].
 */
function planConfederationPolicyGrants(policy, members = []) {
  const grant = policy?.grant;
  if (!grant) return [];
  return selectGrantTargets(grant, members).flatMap((member) => {
    const result = { memberId: member.memberId };
    const current = Math.round(Number(member.contributionPercent));
    if (Number.isFinite(current) && current > grant.contributionFloor) {
      result.contributionPercent = Math.max(grant.contributionFloor, current - grant.contributionStep);
    }
    const university = nextUniversityControl(member.universityControl, grant.universityMax);
    if (university) result.universityControl = university;
    return Object.keys(result).length > 1 ? [result] : [];
  });
}

function isSmallRightsAsk(request, { currentContribution, currentRules } = {}) {
  const asked = request?.contributionPercent;
  if (asked !== null && asked !== undefined && Number(currentContribution) - Number(asked) > SMALL_ASK_CONTRIBUTION_CUT) return false;
  const rules = request?.rules;
  if (!rules) return true;
  if (rules.unAllowed && !currentRules?.unAllowed) return false;
  if (rules.armyAllowed && !currentRules?.armyAllowed) return false;
  if (raisesForeignAutonomy(rules.foreignAutonomy, currentRules?.foreignAutonomy)) return false;
  const limit = currentRules?.armyLimit;
  return !(currentRules?.armyAllowed && limit !== null && limit !== undefined
    && (rules.armyLimit === null || Number(rules.armyLimit) > Number(limit)));
}

// Mali zahtjev KF prihvata minimalnim korakom i kad spremnost nije pozitivna, do tolerancije politike.
function acceptsSmallAsk(policy, willingnessPercent) {
  const tolerance = policy?.smallAskTolerance ?? CONFEDERATION_POLICY[DEFAULT_CONFEDERATION_POLICY].smallAskTolerance;
  return Number(willingnessPercent) > -tolerance * 100;
}

function describeConfederationPolicy(policy) {
  const value = policy ?? resolveConfederationPolicy([], null);
  const period = value.fromYear ? ` (${value.fromYear}${value.toYear ? `-${value.toYear}` : '+'})` : '';
  return `${value.label}${period}${value.note ? `: ${value.note}` : ''}`;
}

export {
  CONFEDERATION_POLICY,
  DEFAULT_CONFEDERATION_POLICY,
  SMALL_ASK_CONTRIBUTION_CUT,
  acceptsSmallAsk,
  describeConfederationPolicy,
  isSmallRightsAsk,
  normalizeConfederationPolicySchedule,
  planConfederationPolicyGrants,
  resolveConfederationPolicy
};
