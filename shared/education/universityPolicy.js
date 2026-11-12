import { resolveFactoryLevel, resolveFactoryLevelThreshold } from '../economy/factoryPolicy.js';
import { ENGINEER_SKILL_KEYS, isEngineerSkill } from './engineerSkillPolicy.js';

const UNIVERSITY_BUILD_COST = 150000;
const UNIVERSITY_BUILD_COST_STEP_RATIO = 0.5;
const UNIVERSITY_XP_POINT_COST = 400;
const UNIVERSITY_XP_DECAY_RATE = 0.015;
const UNIVERSITY_UPKEEP_BASE = 2500;
const UNIVERSITY_UPKEEP_PER_LEVEL = 1500;
const UNIVERSITY_GRADUATE_RATE = 0.2;
const UNIVERSITY_GRADUATE_EXPONENT = 0.8;
const MAX_UNIVERSITY_XP_PER_ACTION = 100000;
const UNIVERSITY_GENERAL_PROFILE = 'general';
const UNIVERSITY_FOCUS_SHARE = 0.5;
const UNIVERSITY_NAME_TYPES = Object.freeze(['Univerzitet', 'Tehnicki univerzitet', 'Politehnicki univerzitet', 'Industrijski univerzitet']);

function normalizeXp(xp) {
  return Math.max(0, Number(xp) || 0);
}

// Nivo univerziteta koristi iste pragove kao fabrika (prelaz L -> L+1 trazi 100 x L poena).
function resolveUniversityLevel(xp) {
  return resolveFactoryLevel(normalizeXp(xp));
}

function resolveUniversityBuildCost(existingCount = 0) {
  const count = Math.max(0, Math.floor(Number(existingCount) || 0));
  return UNIVERSITY_BUILD_COST * (1 + UNIVERSITY_BUILD_COST_STEP_RATIO * count);
}

function resolveUniversityInvestmentCost(points) {
  return Math.max(0, Number(points) || 0) * UNIVERSITY_XP_POINT_COST;
}

function resolveUniversityUpkeep(level) {
  return UNIVERSITY_UPKEEP_BASE + UNIVERSITY_UPKEEP_PER_LEVEL * Math.max(1, Math.floor(Number(level) || 1));
}

function decayUniversityXp(xp) {
  const points = normalizeXp(xp);
  return Math.max(0, points - points * UNIVERSITY_XP_DECAY_RATE);
}

function resolveExpectedGraduates(level) {
  return UNIVERSITY_GRADUATE_RATE * Math.max(1, Number(level) || 1) ** UNIVERSITY_GRADUATE_EXPONENT;
}

// Ceo deo ocekivanja daje sigurne diplomce, decimalni deo je sansa za jos jednog.
function rollGraduateCount(level, random) {
  const expected = resolveExpectedGraduates(level);
  const sure = Math.floor(expected);
  return sure + (random() < expected - sure ? 1 : 0);
}

function normalizeUniversityProfile(profile) {
  return isEngineerSkill(profile) ? profile : UNIVERSITY_GENERAL_PROFILE;
}

// Udeo svake vestine medju diplomcima: opsti profil deli jednako, usmeren daje 50% izabranoj.
function resolveProfileSkillShares(profile) {
  const focus = normalizeUniversityProfile(profile);
  const count = ENGINEER_SKILL_KEYS.length;
  if (focus === UNIVERSITY_GENERAL_PROFILE) return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, 1 / count]));
  const rest = (1 - UNIVERSITY_FOCUS_SHARE) / (count - 1);
  return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, key === focus ? UNIVERSITY_FOCUS_SHARE : rest]));
}

function rollGraduateSkill(profile, random) {
  const shares = resolveProfileSkillShares(profile);
  let roll = random();
  for (const key of ENGINEER_SKILL_KEYS) {
    roll -= shares[key];
    if (roll < 0) return key;
  }
  return ENGINEER_SKILL_KEYS[ENGINEER_SKILL_KEYS.length - 1];
}

function resolveUniversityProgress(xp) {
  const points = normalizeXp(xp);
  const level = resolveUniversityLevel(points);
  const levelXp = resolveFactoryLevelThreshold(level);
  const nextLevelXp = resolveFactoryLevelThreshold(level + 1);
  const xpDecay = points * UNIVERSITY_XP_DECAY_RATE;
  return {
    level,
    xp: points,
    xpIntoLevel: points - levelXp,
    xpForNextLevel: nextLevelXp - levelXp,
    xpToNextLevel: Math.ceil(nextLevelXp - points),
    progressPercent: ((points - levelXp) / (nextLevelXp - levelXp)) * 100,
    xpDecay,
    dropsNextTurn: level > 1 && points - xpDecay < levelXp
  };
}

function pickDefaultUniversityName(cityName, index) {
  const safeIndex = Math.max(0, Math.floor(Number(index) || 0));
  const type = UNIVERSITY_NAME_TYPES[safeIndex % UNIVERSITY_NAME_TYPES.length];
  const round = Math.floor(safeIndex / UNIVERSITY_NAME_TYPES.length);
  return `${type} u gradu ${String(cityName ?? '').trim()}${round > 0 ? ` ${round + 1}` : ''}`;
}

export {
  MAX_UNIVERSITY_XP_PER_ACTION,
  UNIVERSITY_BUILD_COST,
  UNIVERSITY_BUILD_COST_STEP_RATIO,
  UNIVERSITY_FOCUS_SHARE,
  UNIVERSITY_GENERAL_PROFILE,
  UNIVERSITY_UPKEEP_BASE,
  UNIVERSITY_UPKEEP_PER_LEVEL,
  UNIVERSITY_XP_DECAY_RATE,
  UNIVERSITY_XP_POINT_COST,
  decayUniversityXp,
  normalizeUniversityProfile,
  pickDefaultUniversityName,
  resolveExpectedGraduates,
  resolveProfileSkillShares,
  resolveUniversityBuildCost,
  resolveUniversityInvestmentCost,
  resolveUniversityLevel,
  resolveUniversityProgress,
  resolveUniversityUpkeep,
  rollGraduateCount,
  rollGraduateSkill
};
