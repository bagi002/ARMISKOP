import { MAX_MEMBER_ARMY_LIMIT, describeMemberRules } from './memberRulesPolicy.js';
import { UNIVERSITY_CONTROL, nextUniversityControl, resolveUniversityControl } from './universityControlPolicy.js';
import { nextForeignAutonomy } from './foreignAutonomyPolicy.js';
import { buildWeaponLimitRequest, effectiveWeaponLimits } from './weaponLimitPolicy.js';

// Paket prava u zahtjevu AI republike (REQ-SW-614 / REQ-SW-851): UN, vojska, limiti, univerziteti.
// AI KF maksimalno opire davanju UN clanstva republikama (prag bar 95).
const UN_MEMBERSHIP_RELATION_FLOOR = 95;
// Najvise toliko procentnih poena nizi doprinos po pregovoru (REQ-SW-851), da zahtjev bude ostvariv.
// Poslije odbijenog zahtjeva republika trazi manji korak; lojalna republika (teznja ka jakoj KF) trazi
// blag korak samo dok je doprinos iznad LOYAL_CONTRIBUTION_FLOOR.
const DEMAND_CONTRIBUTION_STEP = Object.freeze({ soft: 3, moderate: 4, hard: 5, afterRejection: 3, loyal: 3 });
const LOYAL_CONTRIBUTION_FLOOR = 90;
// Novu vojsku (iz stanja bez vojske) republika trazi tek od ove zelje za nezavisnoscu ili bez zahtjeva za budzet.
const ARMY_DEMAND_DESIRE_MIN = 50;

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
    armyLimit: rules?.armyLimit === null || rules?.armyLimit === undefined ? null : Number(rules.armyLimit),
    weaponLimits: effectiveWeaponLimits(rules)
  };
}

function grantArmy(nextRules) {
  nextRules.armyAllowed = true;
  nextRules.armyLimit = null;
}

// Redoslijed trazenja po agresivnosti; ostar zahtjev trazi i UN i vojsku odjednom.
function applyRightsAsks(nextRules, aggressiveness, { askUn, askArmy, askLimit }) {
  const order = aggressiveness === 'soft'
    ? ['limit', 'army', 'un']
    : ['army', 'limit', 'un'];
  if (aggressiveness === 'hard') {
    if (askUn) nextRules.unAllowed = true;
    if (askArmy) grantArmy(nextRules);
    else if (askLimit) nextRules.armyLimit = null;
    return askUn || askArmy || askLimit;
  }
  for (const step of order) {
    if (step === 'limit' && askLimit) { nextRules.armyLimit = null; return true; }
    if (step === 'army' && askArmy) { grantArmy(nextRules); return true; }
    if (step === 'un' && askUn) { nextRules.unAllowed = true; return true; }
  }
  return false;
}

// Ne trazi UN dok odnos ne dosegne prag prihvatanja — inace spiralno kaznjavanje (REQ-SW-667).
// Poslije odbijanja republika ne trazi ponovo novu vojsku u istom paketu (REQ-SW-851).
function buildRightsRequest(currentRules, aggressiveness, relationValue = 0, {
  asksBudget = false, independenceDesire = 0, previousRejected = false, universityMax = UNIVERSITY_CONTROL.AUTONOMOUS
} = {}) {
  const nextRules = legalRulesOnly(currentRules);
  const parts = [];
  const asks = {
    askUn: !nextRules.unAllowed && Number(relationValue) >= UN_MEMBERSHIP_RELATION_FLOOR,
    askArmy: !nextRules.armyAllowed && !previousRejected
      && (!asksBudget || Number(independenceDesire) >= ARMY_DEMAND_DESIRE_MIN),
    askLimit: nextRules.armyAllowed && nextRules.armyLimit !== null && nextRules.armyLimit !== undefined
      && Number(nextRules.armyLimit) < MAX_MEMBER_ARMY_LIMIT
  };
  let changed = applyRightsAsks(nextRules, aggressiveness, asks);

  // Limiti po tipu naoruzanja idu uz vojsku, od najlakseg tipa (REQ-SW-755).
  const weaponLimits = buildWeaponLimitRequest(legalRulesOnly(currentRules), aggressiveness);
  if (weaponLimits && nextRules.armyAllowed) {
    nextRules.weaponLimits = weaponLimits;
    changed = true;
  }
  // Jedan stepen vise autonomije univerziteta, ne preko granice politike KF (REQ-SW-849 / REQ-SW-851).
  const university = nextUniversityControl(resolveUniversityControl(currentRules), universityMax);
  if (university) {
    nextRules.universityControl = university;
    changed = true;
  }
  // Visi nivo u spoljnim poslovima (REQ-SW-931): krupan zahtjev kao nova vojska, pa isti prag zelje i bez
  // ponavljanja poslije odbijanja; nikad zajedno sa novom vojskom.
  const foreign = nextForeignAutonomy(currentRules?.foreignAutonomy);
  if (foreign && !asks.askArmy && !previousRejected && Number(independenceDesire) >= ARMY_DEMAND_DESIRE_MIN) {
    nextRules.foreignAutonomy = foreign;
    changed = true;
  }

  if (changed) parts.push(`prava: ${describeMemberRules(nextRules)}`);
  return { rules: changed ? nextRules : null, parts };
}

// Samo povećanje limita vojske i naoružanja (REQ-SW-1809).
function buildArmyLimitRequest(currentRules, aggressiveness) {
  const nextRules = legalRulesOnly(currentRules);
  const askLimit = nextRules.armyLimit !== null && nextRules.armyLimit < MAX_MEMBER_ARMY_LIMIT;
  if (askLimit) nextRules.armyLimit = null;
  const weaponLimits = buildWeaponLimitRequest(legalRulesOnly(currentRules), aggressiveness);
  if (weaponLimits) nextRules.weaponLimits = weaponLimits;
  if (!askLimit && !weaponLimits) return { rules: null, parts: [] };
  return { rules: nextRules, parts: [`prava: ${describeMemberRules(nextRules)}`] };
}

// Lojalna republika (teznja ka jakoj KF) od prava trazi samo blazi stepen univerziteta, najvise smjernice KF.
function buildLoyalRightsRequest(currentRules, universityMax = UNIVERSITY_CONTROL.GUIDED) {
  const max = universityMax === UNIVERSITY_CONTROL.FEDERAL ? universityMax : UNIVERSITY_CONTROL.GUIDED;
  const university = nextUniversityControl(resolveUniversityControl(currentRules), max);
  if (!university) return { rules: null, parts: [] };
  const nextRules = { ...legalRulesOnly(currentRules), universityControl: university };
  return { rules: nextRules, parts: [`prava: ${describeMemberRules(nextRules)}`] };
}

// Ciljni doprinos jednog pregovora: ka zeljenom, ali najvise korak agresivnosti nize.
function resolveDemandContribution(current, desired, aggressiveness, { previousRejected = false, loyal = false } = {}) {
  if (desired >= current) return desired;
  if (loyal) {
    if (current <= LOYAL_CONTRIBUTION_FLOOR) return current;
    return Math.max(desired, LOYAL_CONTRIBUTION_FLOOR, current - DEMAND_CONTRIBUTION_STEP.loyal);
  }
  const step = previousRejected
    ? DEMAND_CONTRIBUTION_STEP.afterRejection
    : DEMAND_CONTRIBUTION_STEP[aggressiveness] ?? DEMAND_CONTRIBUTION_STEP.hard;
  return Math.max(desired, current - step);
}

export {
  ARMY_DEMAND_DESIRE_MIN,
  DEMAND_CONTRIBUTION_STEP,
  LOYAL_CONTRIBUTION_FLOOR,
  UN_MEMBERSHIP_RELATION_FLOOR,
  buildArmyLimitRequest,
  buildLoyalRightsRequest,
  buildRightsRequest,
  countMissingRights,
  resolveDemandAggressiveness,
  resolveDemandContribution
};
