const ENGINEER_CAREER_TURNS = 40;
const ENGINEER_XP_STEP = 40;
const ENGINEER_XP_BASE_GAIN = 10;
const ENGINEER_XP_PER_FACTORY_LEVEL = 2;
const ENGINEER_START_SPREAD_MIN = 0.3;
const ENGINEER_START_SPREAD_WIDTH = 0.4;
const ENGINEER_CAREER_LOG_LIMIT = 5;

// Pocetni nivo raste sa nivoom univerziteta bez gornje granice: 1 + floor(U x (0.3 + 0.4 x r)).
function rollEngineerStartLevel(universityLevel, random) {
  const level = Math.max(1, Math.floor(Number(universityLevel) || 1));
  return 1 + Math.floor(level * (ENGINEER_START_SPREAD_MIN + ENGINEER_START_SPREAD_WIDTH * random()));
}

// Raspon i prosek pocetnog nivoa (prosek kroz ravnomerne uzorke r u [0, 1)).
function resolveEngineerStartLevelRange(universityLevel) {
  const samples = 200;
  const levels = Array.from({ length: samples }, (_, index) => rollEngineerStartLevel(universityLevel, () => (index + 0.5) / samples));
  return {
    min: Math.min(...levels),
    max: Math.max(...levels),
    average: levels.reduce((sum, level) => sum + level, 0) / samples
  };
}

// Ukupno XP za nivo L; prelaz L -> L+1 trazi 40 x L, bez gornje granice nivoa.
function resolveEngineerLevelThreshold(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return (ENGINEER_XP_STEP * safeLevel * (safeLevel - 1)) / 2;
}

function resolveEngineerLevel(xp) {
  const points = Math.max(0, Number(xp) || 0);
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * points) / ENGINEER_XP_STEP)) / 2));
  while (resolveEngineerLevelThreshold(level + 1) <= points) level += 1;
  while (level > 1 && resolveEngineerLevelThreshold(level) > points) level -= 1;
  return level;
}

function resolveEngineerProgress(xp) {
  const points = Math.max(0, Number(xp) || 0);
  const level = resolveEngineerLevel(points);
  const levelXp = resolveEngineerLevelThreshold(level);
  const nextLevelXp = resolveEngineerLevelThreshold(level + 1);
  return {
    level,
    xpIntoLevel: points - levelXp,
    xpForNextLevel: nextLevelXp - levelXp,
    progressPercent: ((points - levelXp) / (nextLevelXp - levelXp)) * 100
  };
}

// XP po potezu na poslu: veca fabrika brze razvija inzenjera.
function resolveEngineerXpGain(factoryLevel) {
  return ENGINEER_XP_BASE_GAIN + ENGINEER_XP_PER_FACTORY_LEVEL * Math.max(1, Math.floor(Number(factoryLevel) || 1));
}

function resolveRemainingCareerTurns(graduatedTurn, turnNumber) {
  return Math.max(0, ENGINEER_CAREER_TURNS - (Number(turnNumber) - Number(graduatedTurn)));
}

function isEngineerRetiring(graduatedTurn, turnNumber) {
  return Number(turnNumber) - Number(graduatedTurn) >= ENGINEER_CAREER_TURNS;
}

// Procena nivoa na kraju radnog veka ako ostane u fabrici datog nivoa.
function projectEngineerFinalLevel(xp, remainingTurns, factoryLevel, xpFactor = 1) {
  if (!factoryLevel) return resolveEngineerLevel(xp);
  return resolveEngineerLevel(Number(xp) + remainingTurns * resolveEngineerXpGain(factoryLevel) * xpFactor);
}

function appendCareerEntry(career, entry) {
  return [...(Array.isArray(career) ? career : []), entry].slice(-ENGINEER_CAREER_LOG_LIMIT);
}

export {
  ENGINEER_CAREER_LOG_LIMIT,
  ENGINEER_CAREER_TURNS,
  ENGINEER_XP_BASE_GAIN,
  ENGINEER_XP_PER_FACTORY_LEVEL,
  ENGINEER_XP_STEP,
  appendCareerEntry,
  isEngineerRetiring,
  projectEngineerFinalLevel,
  resolveEngineerLevel,
  resolveEngineerLevelThreshold,
  resolveEngineerProgress,
  resolveEngineerStartLevelRange,
  resolveEngineerXpGain,
  resolveRemainingCareerTurns,
  rollEngineerStartLevel
};
