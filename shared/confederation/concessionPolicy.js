import { secessionIntent } from './memberLeveragePolicy.js';

// Velicina ustupka KF clanici po jednom pregovoru (REQ-SW-744, Issue #83).
// KF nikad ne daje sve odjednom: doprinos pada za nekoliko procentnih poena, vojska raste u malim
// koracima srazmjerno vojsci KF i nikad ne prelazi mali dio vojske KF; UN i vojska bez ogranicenja
// se nikad ne daju kao kontra. scale 0..1 je koliko KF mora popustiti (opstanak, odnos, snaga).
const CONCESSION_LIMITS = Object.freeze({
  contributionStepMin: 2,
  contributionStepMax: 8,
  armyStepShareMin: 0.02,
  armyStepShareMax: 0.06,
  armyCapShare: 0.15,
  armyFallbackSoldiers: 10000,
  armyRound: 100,
  leverageRelationFloor: -15,
  leverageScaleMax: 0.5
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function clampPercent(value) {
  return clamp(Math.round(Number(value) || 0), 0, 100);
}

function roundDown(value) {
  return Math.floor(value / CONCESSION_LIMITS.armyRound) * CONCESSION_LIMITS.armyRound;
}

function lerp(min, max, scale) {
  return min + (max - min) * clamp(Number(scale) || 0, 0, 1);
}

// Vojska KF kao osnova za korak i plafon; bez podatka (ili 0) uzima se rezervna vrijednost.
function resolveArmyBase(confederationSoldiers) {
  const soldiers = Number(confederationSoldiers);
  return Number.isFinite(soldiers) && soldiers > 0 ? soldiers : CONCESSION_LIMITS.armyFallbackSoldiers;
}

function resolveArmyCap(confederationSoldiers) {
  return Math.max(CONCESSION_LIMITS.armyRound, roundDown(resolveArmyBase(confederationSoldiers) * CONCESSION_LIMITS.armyCapShare));
}

function resolveArmyStep(confederationSoldiers, scale) {
  const share = lerp(CONCESSION_LIMITS.armyStepShareMin, CONCESSION_LIMITS.armyStepShareMax, scale);
  return Math.max(CONCESSION_LIMITS.armyRound, roundDown(resolveArmyBase(confederationSoldiers) * share));
}

function resolveContributionStep(scale) {
  return Math.round(lerp(CONCESSION_LIMITS.contributionStepMin, CONCESSION_LIMITS.contributionStepMax, scale));
}

function normalizeCurrentRules(rules) {
  const armyAllowed = Boolean(rules?.armyAllowed);
  const limit = rules?.armyLimit;
  return {
    unAllowed: Boolean(rules?.unAllowed),
    armyAllowed,
    armyLimit: armyAllowed && limit !== null && limit !== undefined ? Number(limit) : null
  };
}

function wantsMoreArmy(requested, current) {
  if (!requested?.armyAllowed) return false;
  if (!current.armyAllowed) return true;
  if (current.armyLimit === null) return false;
  return requested.armyLimit === null || requested.armyLimit === undefined || Number(requested.armyLimit) > current.armyLimit;
}

// Vojska po koraku: od trenutnog limita (0 bez vojske) najvise +korak, do trazenog i do plafona.
function grantArmy(requested, current, { scale, confederationSoldiers }) {
  if (!wantsMoreArmy(requested, current)) return { armyAllowed: current.armyAllowed, armyLimit: current.armyLimit };
  const base = current.armyAllowed ? current.armyLimit : 0;
  const cap = resolveArmyCap(confederationSoldiers);
  const asked = requested.armyLimit === null || requested.armyLimit === undefined ? Infinity : Number(requested.armyLimit);
  const limit = Math.min(asked, base + resolveArmyStep(confederationSoldiers, scale), cap);
  if (limit <= base) return { armyAllowed: current.armyAllowed, armyLimit: current.armyLimit };
  return { armyAllowed: true, armyLimit: limit };
}

/**
 * Kontra-ponuda KF: { contributionPercent?, rules? } spremno za applyRightsDemandCounter.
 * Uvijek postavlja polja koja je zahtjev trazio (da trazena vrijednost ne prodje mimo kontre).
 * armyAllowed: false -> doprinos samo (budzetski ustupak bez vojske).
 */
function buildConcessionCounter(request, {
  currentContribution,
  currentRules,
  confederationSoldiers,
  scale = 0,
  allowArmy = true
} = {}) {
  const extras = {};
  if (request?.contributionPercent !== null && request?.contributionPercent !== undefined) {
    const asked = clampPercent(request.contributionPercent);
    const current = currentContribution === null || currentContribution === undefined ? null : clampPercent(currentContribution);
    extras.contributionPercent = current === null || asked >= current
      ? asked
      : Math.max(asked, current - resolveContributionStep(scale));
  }
  if (request?.rules) {
    const current = normalizeCurrentRules(currentRules);
    const army = allowArmy
      ? grantArmy(request.rules, current, { scale, confederationSoldiers })
      : { armyAllowed: current.armyAllowed, armyLimit: current.armyLimit };
    // UN se nikad ne daje kontrom, a vec dato pravo se ne oduzima.
    extras.rules = { ...request.rules, unAllowed: current.unAllowed, ...army };
  }
  return extras;
}

// Da li kontra stvarno nesto mijenja u odnosu na trenutno stanje clanice.
function counterChangesAnything(counter, { currentContribution, currentRules } = {}) {
  if (counter.contributionPercent !== undefined && counter.contributionPercent !== clampPercent(currentContribution)) return true;
  if (!counter.rules) return false;
  const current = normalizeCurrentRules(currentRules);
  return counter.rules.armyAllowed !== current.armyAllowed || counter.rules.armyLimit !== current.armyLimit;
}

// Opstanak KF: osnovni ustupak 0.35, raste sa namjerom izlaska i snagom clanice.
function survivalScale({ stance, strength }) {
  const s = clamp((Number(strength) || 50) / 100, 0, 1);
  return clamp(0.35 + 0.65 * secessionIntent(stance ?? {}) * s, 0.35, 1);
}

// Redovno prihvatanje: sto je odnos visi iznad praga, to je ustupak veci.
function relationScale(relation, threshold) {
  return clamp(0.3 + ((Number(relation) || 0) - Number(threshold)) / 50, 0.3, 1);
}

// Jaka clanica (blazi prag, rezim "ustupci"): samo budzet, najvise pola punog koraka.
function leverageScale(rightsThresholdShift) {
  return clamp(-Number(rightsThresholdShift) / 20, 0, 1) * CONCESSION_LIMITS.leverageScaleMax;
}

export {
  CONCESSION_LIMITS,
  buildConcessionCounter,
  counterChangesAnything,
  leverageScale,
  relationScale,
  resolveArmyCap,
  resolveArmyStep,
  resolveContributionStep,
  survivalScale
};
