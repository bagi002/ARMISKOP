import { ENGINEER_SKILL_KEYS, isEngineerSkill } from './engineerSkillPolicy.js';

// Usmerenje univerziteta: tezina 0-10 po vestini, udeo diplomaca = tezina / zbir tezina (REQ-SW-260).
const UNIVERSITY_SKILL_WEIGHT_MAX = 10;
const UNIVERSITY_EVEN_WEIGHT = 5;
const UNIVERSITY_FOCUS_WEIGHT = 9;
const UNIVERSITY_OTHER_WEIGHT = 3;

// Stari profil u tezine: opsti 5/5/5/5, usmeren 9/3/3/3 (= 50% izabranoj vestini, kao ranije).
function defaultSkillWeights(profile) {
  if (!isEngineerSkill(profile)) return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, UNIVERSITY_EVEN_WEIGHT]));
  return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, key === profile ? UNIVERSITY_FOCUS_WEIGHT : UNIVERSITY_OTHER_WEIGHT]));
}

function clampWeight(value) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(UNIVERSITY_SKILL_WEIGHT_MAX, number));
}

function parseWeights(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Tezine iz baze (JSON) ili objekta; neispravne ili sve nule vracaju podrazumevane za profil.
function normalizeSkillWeights(raw, profile = 'general') {
  const parsed = parseWeights(raw);
  if (!parsed || typeof parsed !== 'object') return defaultSkillWeights(profile);
  const weights = Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, clampWeight(parsed[key] ?? 0)]));
  return Object.values(weights).some((weight) => weight > 0) ? weights : defaultSkillWeights(profile);
}

function resolveSkillShares(weights) {
  const safe = normalizeSkillWeights(weights);
  const total = ENGINEER_SKILL_KEYS.reduce((sum, key) => sum + safe[key], 0);
  return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, safe[key] / total]));
}

// Profil za prikaz i filtere: jedna vestina sa najvecom tezinom, inace opsti.
function deriveProfileFromWeights(weights) {
  const safe = normalizeSkillWeights(weights);
  const top = Math.max(...ENGINEER_SKILL_KEYS.map((key) => safe[key]));
  const leaders = ENGINEER_SKILL_KEYS.filter((key) => safe[key] === top);
  return leaders.length === 1 ? leaders[0] : 'general';
}

function rollGraduateSkillByWeights(weights, random) {
  const shares = resolveSkillShares(weights);
  let roll = random();
  for (const key of ENGINEER_SKILL_KEYS) {
    roll -= shares[key];
    if (roll < 0) return key;
  }
  return ENGINEER_SKILL_KEYS[ENGINEER_SKILL_KEYS.length - 1];
}

export {
  UNIVERSITY_SKILL_WEIGHT_MAX,
  defaultSkillWeights,
  deriveProfileFromWeights,
  normalizeSkillWeights,
  resolveSkillShares,
  rollGraduateSkillByWeights
};
