import { ENGINEER_SKILL_KEYS, isEngineerSkill } from './engineerSkillPolicy.js';

// Usmerenje univerziteta: tezina 0-10 po vestini, udeo vestine medju diplomcima = tezina / zbir tezina (REQ-SW-260).
const UNIVERSITY_FOCUS_MAX_WEIGHT = 10;
const UNIVERSITY_GENERAL_WEIGHT = 5;
const UNIVERSITY_PROFILE_FOCUS_WEIGHT = 9;
const UNIVERSITY_PROFILE_REST_WEIGHT = 3;

// Opsti profil = jednake tezine; usmeren profil 9/3/3/3 daje izabranoj vestini 50% kao ranije.
function resolveProfileWeights(profile) {
  return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => {
    if (!isEngineerSkill(profile)) return [key, UNIVERSITY_GENERAL_WEIGHT];
    return [key, key === profile ? UNIVERSITY_PROFILE_FOCUS_WEIGHT : UNIVERSITY_PROFILE_REST_WEIGHT];
  }));
}

function parseWeights(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function clampWeight(value) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.max(0, Math.min(UNIVERSITY_FOCUS_MAX_WEIGHT, number)) : 0;
}

// Tezine iz baze ili zahteva; neispravne ili sve nule padaju na tezine profila.
function normalizeSkillWeights(raw, fallbackProfile = 'general') {
  const parsed = parseWeights(raw);
  if (!parsed) return resolveProfileWeights(fallbackProfile);
  const weights = Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, clampWeight(parsed[key])]));
  return Object.values(weights).some((weight) => weight > 0) ? weights : resolveProfileWeights(fallbackProfile);
}

function resolveSkillShares(weights) {
  const total = ENGINEER_SKILL_KEYS.reduce((sum, key) => sum + (weights[key] ?? 0), 0);
  if (total <= 0) return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, 1 / ENGINEER_SKILL_KEYS.length]));
  return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, (weights[key] ?? 0) / total]));
}

// Oznaka profila za liste i filtere: jedna najjaca vestina, inace "general".
function deriveProfileFromWeights(weights) {
  const top = Math.max(...ENGINEER_SKILL_KEYS.map((key) => weights[key] ?? 0));
  const leaders = ENGINEER_SKILL_KEYS.filter((key) => (weights[key] ?? 0) === top);
  return leaders.length === 1 ? leaders[0] : 'general';
}

function rollSkillFromShares(shares, random) {
  let roll = random();
  for (const key of ENGINEER_SKILL_KEYS) {
    roll -= shares[key] ?? 0;
    if (roll < 0) return key;
  }
  return [...ENGINEER_SKILL_KEYS].reverse().find((key) => (shares[key] ?? 0) > 0) ?? ENGINEER_SKILL_KEYS[0];
}

export {
  UNIVERSITY_FOCUS_MAX_WEIGHT,
  UNIVERSITY_GENERAL_WEIGHT,
  deriveProfileFromWeights,
  normalizeSkillWeights,
  resolveProfileWeights,
  resolveSkillShares,
  rollSkillFromShares
};
