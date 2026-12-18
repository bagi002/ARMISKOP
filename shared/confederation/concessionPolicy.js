// Velicina ustupka KF clanici po jednom pregovoru (REQ-SW-744, Issue #83).
// KF nikad ne daje sve odjednom: doprinos pada za nekoliko procentnih poena, vojska raste u malim
// koracima srazmjerno vojsci KF i nikad ne prelazi mali dio vojske KF; UN i vojska bez ogranicenja
// se nikad ne daju kao kontra. scale 0..1 je spremnost KF iz bargainingPolicy (REQ-SW-745).
import { effectiveWeaponLimits, grantWeaponLimits, sameWeaponLimits } from './weaponLimitPolicy.js';
import { grantForeignAutonomy, resolveForeignAutonomy } from './foreignAutonomyPolicy.js';
import { capUniversityControl, grantUniversityControl, resolveUniversityControl } from './universityControlPolicy.js';

const CONCESSION_LIMITS = Object.freeze({
  contributionStepMin: 2,
  contributionStepMax: 8,
  armyStepShareMin: 0.02,
  armyStepShareMax: 0.06,
  armyCapShare: 0.15,
  armyFallbackSoldiers: 10000,
  armyRound: 100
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

// Politika KF (REQ-SW-849) moze podici najmanji korak; najveci korak ostaje isti.
function resolveContributionStep(scale, stepMin = CONCESSION_LIMITS.contributionStepMin) {
  const step = Math.round(lerp(CONCESSION_LIMITS.contributionStepMin, CONCESSION_LIMITS.contributionStepMax, scale));
  return clamp(Math.max(step, Number(stepMin) || 0), CONCESSION_LIMITS.contributionStepMin, CONCESSION_LIMITS.contributionStepMax);
}

function normalizeCurrentRules(rules) {
  const armyAllowed = Boolean(rules?.armyAllowed);
  const limit = rules?.armyLimit;
  return {
    unAllowed: Boolean(rules?.unAllowed),
    armyAllowed,
    armyLimit: armyAllowed && limit !== null && limit !== undefined ? Number(limit) : null,
    weaponLimits: effectiveWeaponLimits({ armyAllowed, weaponLimits: rules?.weaponLimits ?? null }),
    universityControl: resolveUniversityControl(rules),
    foreignAutonomy: resolveForeignAutonomy(rules)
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
  confederationWeapons,
  willingness = 0,
  scale = 0,
  allowArmy = true,
  contributionStepMin,
  universityMax
} = {}) {
  const extras = {};
  if (request?.contributionPercent !== null && request?.contributionPercent !== undefined) {
    const asked = clampPercent(request.contributionPercent);
    const current = currentContribution === null || currentContribution === undefined ? null : clampPercent(currentContribution);
    // Ostvariv zahtjev (najvise 8 p.p.): spremna KF daje bar pola trazenog smanjenja (REQ-SW-851).
    const cut = current === null ? 0 : current - asked;
    const halfAsked = cut > 0 && cut <= CONCESSION_LIMITS.contributionStepMax ? Math.ceil(cut / 2) : 0;
    const step = Math.max(resolveContributionStep(scale, contributionStepMin), halfAsked);
    extras.contributionPercent = current === null || asked >= current ? asked : Math.max(asked, current - step);
  }
  if (request?.rules) {
    const current = normalizeCurrentRules(currentRules);
    const army = allowArmy
      ? grantArmy(request.rules, current, { scale, confederationSoldiers })
      : { armyAllowed: current.armyAllowed, armyLimit: current.armyLimit };
    // UN se nikad ne daje kontrom, a vec dato pravo se ne oduzima.
    // Tesko naoruzanje po tipu (REQ-SW-755) samo uz dozvoljenu vojsku; bez spremnosti ostaje trenutni limit.
    const weaponLimits = allowArmy && army.armyAllowed
      ? grantWeaponLimits(request.rules.weaponLimits, current, { willingness, confederationWeapons })
      : current.weaponLimits;
    // Autonomija univerziteta (REQ-SW-813): najvise jedan stepen po pregovoru i do granice politike KF (REQ-SW-849).
    const universityControl = capUniversityControl(
      grantUniversityControl(request.rules.universityControl, current.universityControl),
      current.universityControl,
      universityMax
    );
    extras.rules = { ...request.rules, unAllowed: current.unAllowed, ...army, weaponLimits, universityControl };
    // Spoljni poslovi (REQ-SW-931): najvise jedan nivo vise po pregovoru; netrazen nivo se ne dira.
    if (request.rules.foreignAutonomy !== undefined) {
      extras.rules.foreignAutonomy = grantForeignAutonomy(request.rules.foreignAutonomy, current.foreignAutonomy);
    }
  }
  return extras;
}

// Da li kontra stvarno nesto mijenja u odnosu na trenutno stanje clanice.
function counterChangesAnything(counter, { currentContribution, currentRules } = {}) {
  if (counter.contributionPercent !== undefined && counter.contributionPercent !== clampPercent(currentContribution)) return true;
  if (!counter.rules) return false;
  const current = normalizeCurrentRules(currentRules);
  return counter.rules.armyAllowed !== current.armyAllowed || counter.rules.armyLimit !== current.armyLimit
    || !sameWeaponLimits(counter.rules.weaponLimits, current.weaponLimits)
    || resolveUniversityControl(counter.rules) !== current.universityControl
    || (counter.rules.foreignAutonomy ?? current.foreignAutonomy) !== current.foreignAutonomy;
}

// Udio trazenog koji kontra stvarno daje (REQ-SW-833): smanjenje doprinosa i vojska; null kada nista od toga nije trazeno.
const TOKEN_CONCESSION_SHARE = 0.5;

function resolveGrantedShare(request, counter, { currentContribution, currentRules } = {}) {
  const shares = [];
  const current = clampPercent(currentContribution);
  const asked = request?.contributionPercent;
  if (asked !== null && asked !== undefined && clampPercent(asked) < current) {
    const given = counter.contributionPercent === undefined ? current : clampPercent(counter.contributionPercent);
    shares.push(Math.max(0, current - given) / (current - clampPercent(asked)));
  }
  const rules = normalizeCurrentRules(currentRules);
  if (request?.rules?.armyAllowed && !rules.armyAllowed) shares.push(counter.rules?.armyAllowed ? 1 : 0);
  if (!shares.length) return null;
  return shares.reduce((sum, share) => sum + share, 0) / shares.length;
}

export {
  CONCESSION_LIMITS,
  TOKEN_CONCESSION_SHARE,
  resolveGrantedShare,
  buildConcessionCounter,
  counterChangesAnything,
  resolveArmyCap,
  resolveArmyStep,
  resolveContributionStep
};
