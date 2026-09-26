const FACTORY_BUILD_COST = 60000;
const FACTORY_XP_STEP = 100;
const FACTORY_XP_POINT_COST = 300;
const FACTORY_XP_DECAY_PER_LEVEL = 10;
const FACTORY_BASE_WORKERS = 1500;
const FACTORY_WORKERS_PER_XP = 15;
const FACTORY_PROFIT_PER_WORKER = 1.5;
const MAX_FACTORY_XP_PER_ACTION = 100000;

function normalizeXp(xp) {
  return Math.max(0, Number(xp) || 0);
}

// Ukupno XP potrebno za nivo L; prelaz sa L na L+1 trazi FACTORY_XP_STEP x L poena, bez gornje granice.
function resolveFactoryLevelThreshold(level) {
  const safeLevel = Math.max(1, Math.floor(level));
  return (FACTORY_XP_STEP * safeLevel * (safeLevel - 1)) / 2;
}

function resolveFactoryLevel(xp) {
  const points = normalizeXp(xp);
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * points) / FACTORY_XP_STEP)) / 2));
  while (resolveFactoryLevelThreshold(level + 1) <= points) level += 1;
  while (level > 1 && resolveFactoryLevelThreshold(level) > points) level -= 1;
  return level;
}

function resolveFactoryXpDecay(level) {
  return FACTORY_XP_DECAY_PER_LEVEL * Math.max(1, level);
}

function decayFactoryXp(xp) {
  const points = normalizeXp(xp);
  return Math.max(0, points - resolveFactoryXpDecay(resolveFactoryLevel(points)));
}

function resolveFactoryInvestmentCost(points) {
  return Math.max(0, Number(points) || 0) * FACTORY_XP_POINT_COST;
}

// Napredak ka sledecem nivou i upozorenje da fabrika posle poteza pada nivo.
function resolveFactoryProgress(xp) {
  const points = normalizeXp(xp);
  const level = resolveFactoryLevel(points);
  const levelXp = resolveFactoryLevelThreshold(level);
  const nextLevelXp = resolveFactoryLevelThreshold(level + 1);
  const xpDecay = resolveFactoryXpDecay(level);
  return {
    level,
    xp: points,
    levelXp,
    nextLevelXp,
    xpIntoLevel: points - levelXp,
    xpForNextLevel: nextLevelXp - levelXp,
    xpToNextLevel: Math.ceil(nextLevelXp - points),
    progressPercent: ((points - levelXp) / (nextLevelXp - levelXp)) * 100,
    xpDecay,
    dropsNextTurn: level > 1 && points - xpDecay < levelXp
  };
}

// Svaki nivo dodaje radna mesta srazmerno XP-u koji trazi (FACTORY_WORKERS_PER_XP po poenu praga),
// pa skuplji nivo daje vise radnika: 1500, 3000, 6000, 10500, ...
function resolveFactoryCapacity(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return FACTORY_BASE_WORKERS + FACTORY_WORKERS_PER_XP * resolveFactoryLevelThreshold(safeLevel);
}

function resolveFactoryCapacityGain(level) {
  return resolveFactoryCapacity(Math.max(1, Math.floor(Number(level) || 1)) + 1) - resolveFactoryCapacity(level);
}

function resolveFactoryProfit(workers) {
  return Math.max(0, Number(workers) || 0) * FACTORY_PROFIT_PER_WORKER;
}

export {
  FACTORY_BASE_WORKERS,
  FACTORY_BUILD_COST,
  FACTORY_PROFIT_PER_WORKER,
  FACTORY_WORKERS_PER_XP,
  FACTORY_XP_DECAY_PER_LEVEL,
  FACTORY_XP_POINT_COST,
  FACTORY_XP_STEP,
  MAX_FACTORY_XP_PER_ACTION,
  decayFactoryXp,
  resolveFactoryCapacity,
  resolveFactoryCapacityGain,
  resolveFactoryInvestmentCost,
  resolveFactoryLevel,
  resolveFactoryLevelThreshold,
  resolveFactoryProfit,
  resolveFactoryProgress,
  resolveFactoryXpDecay
};
