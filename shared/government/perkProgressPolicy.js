import { PERKS } from './governmentCatalog.js';

const PERK_MAX_LEVEL = 10;
const PERK_XP_STEP = 20;
const PERK_STRENGTH_K = 4;

// XP perka po potezu prema tome gde inzenjer radi.
const PERK_XP_GAIN = Object.freeze({ matchingMinistry: 10, premier: 8, otherMinistry: 4, factory: 1, idle: 0 });

// Vestina inzenjera povecava sansu za perkove srodnih ministarstava (tezina 3 umesto 1).
const SKILL_MINISTRY_AFFINITY = Object.freeze({
  rationalization: ['finance'],
  productivity: ['industry'],
  development: ['education'],
  maintenance: ['defense', 'infrastructure']
});
const AFFINITY_WEIGHT = 3;

// Ukupno XP za nivo L; prelaz L -> L+1 trazi 20 x L, najvise nivo 10.
function resolvePerkLevelThreshold(level) {
  const safe = Math.min(PERK_MAX_LEVEL, Math.max(1, Math.floor(Number(level) || 1)));
  return (PERK_XP_STEP * safe * (safe - 1)) / 2;
}

function resolvePerkLevel(xp) {
  const points = Math.max(0, Number(xp) || 0);
  let level = 1;
  while (level < PERK_MAX_LEVEL && resolvePerkLevelThreshold(level + 1) <= points) level += 1;
  return level;
}

function resolvePerkProgress(xp) {
  const points = Math.max(0, Number(xp) || 0);
  const level = resolvePerkLevel(points);
  if (level >= PERK_MAX_LEVEL) return { perkLevel: level, perkXpIntoLevel: 0, perkXpForNextLevel: 0, perkMaxed: true };
  const current = resolvePerkLevelThreshold(level);
  return {
    perkLevel: level,
    perkXpIntoLevel: points - current,
    perkXpForNextLevel: resolvePerkLevelThreshold(level + 1) - current,
    perkMaxed: false
  };
}

function capPerkXp(xp) {
  return Math.min(resolvePerkLevelThreshold(PERK_MAX_LEVEL), Math.max(0, Number(xp) || 0));
}

// Snaga perka 0..1: 1 - e^(-L/4) (nivo 1 = 22%, 3 = 53%, 5 = 71%, 10 = 92%).
function resolvePerkStrength(level) {
  const safe = Math.max(0, Number(level) || 0);
  return safe <= 0 ? 0 : 1 - Math.exp(-safe / PERK_STRENGTH_K);
}

function rollEngineerPerk(skill, random) {
  const affine = SKILL_MINISTRY_AFFINITY[skill] ?? [];
  const weights = PERKS.map((perk) => (affine.includes(perk.ministry) ? AFFINITY_WEIGHT : 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = random() * total;
  for (let index = 0; index < PERKS.length; index += 1) {
    roll -= weights[index];
    if (roll < 0) return PERKS[index].key;
  }
  return PERKS[PERKS.length - 1].key;
}

// Postojeci inzenjeri dobijaju perk na nivou 1 + floor(nivo inzenjera / 4).
function resolveInitialPerkXp(engineerLevel) {
  return resolvePerkLevelThreshold(1 + Math.floor(Math.max(1, Number(engineerLevel) || 1) / 4));
}

export {
  PERK_MAX_LEVEL,
  PERK_STRENGTH_K,
  PERK_XP_GAIN,
  PERK_XP_STEP,
  SKILL_MINISTRY_AFFINITY,
  capPerkXp,
  resolveInitialPerkXp,
  resolvePerkLevel,
  resolvePerkLevelThreshold,
  resolvePerkProgress,
  resolvePerkStrength,
  rollEngineerPerk
};
