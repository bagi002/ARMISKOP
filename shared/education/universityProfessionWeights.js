import { PROFESSION_KEYS } from './engineerTraits.js';

// Usmjerenje univerziteta na struke: težina 0-10 po struci, udio = težina / zbir (REQ-SW-1591).
const UNIVERSITY_PROFESSION_WEIGHT_MAX = 10;
const UNIVERSITY_PROFESSION_EVEN_WEIGHT = 5;

const defaultProfessionWeights = () => Object.fromEntries(PROFESSION_KEYS.map((key) => [key, UNIVERSITY_PROFESSION_EVEN_WEIGHT]));

function parse(raw) {
  if (raw && typeof raw === 'object') return raw;
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clampWeight(value) {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.max(0, Math.min(UNIVERSITY_PROFESSION_WEIGHT_MAX, number)) : 0;
}

// NULL, neispravno ili sve nule daju ravnomjerno (stari univerziteti).
function normalizeProfessionWeights(raw) {
  const parsed = parse(raw);
  if (!parsed) return defaultProfessionWeights();
  const weights = Object.fromEntries(PROFESSION_KEYS.map((key) => [key, clampWeight(parsed[key] ?? 0)]));
  return Object.values(weights).some((weight) => weight > 0) ? weights : defaultProfessionWeights();
}

function resolveProfessionShares(weights) {
  const safe = normalizeProfessionWeights(weights);
  const total = PROFESSION_KEYS.reduce((sum, key) => sum + safe[key], 0);
  return Object.fromEntries(PROFESSION_KEYS.map((key) => [key, safe[key] / total]));
}

function rollProfessionByWeights(weights, random) {
  const shares = resolveProfessionShares(weights);
  let roll = random();
  for (const key of PROFESSION_KEYS) {
    roll -= shares[key];
    if (roll < 0) return key;
  }
  return [...PROFESSION_KEYS].reverse().find((key) => shares[key] > 0);
}

export {
  UNIVERSITY_PROFESSION_EVEN_WEIGHT,
  UNIVERSITY_PROFESSION_WEIGHT_MAX,
  defaultProfessionWeights,
  normalizeProfessionWeights,
  resolveProfessionShares,
  rollProfessionByWeights
};
