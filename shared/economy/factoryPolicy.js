const FACTORY_BUILD_COST = 60000;
// Svaka postojeca fabrika u istom gradu poskupljuje sledecu za ovaj udeo osnovne cene.
const FACTORY_BUILD_COST_STEP_RATIO = 0.5;
const FACTORY_XP_STEP = 100;
const FACTORY_XP_POINT_COST = 300;
// Udeo trenutnog XP-a koji fabrika gubi svaki potez; odrzavanje raste sporije od kapaciteta,
// pa svaki nivo vraca isti procenat ulozenog (oko 4.75% po potezu uz pune radnike).
const FACTORY_XP_DECAY_RATE = 0.015;
const FACTORY_BASE_WORKERS = 1500;
const FACTORY_WORKERS_PER_XP = 7.5;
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

function clampShare(value) {
  return Math.max(0, Math.min(0.95, Number(value) || 0));
}

// decayReduction: udeo za koji inzenjeri odrzavanja usporavaju pad XP-a (0 bez inzenjera).
function resolveFactoryXpDecay(xp, decayReduction = 0) {
  return normalizeXp(xp) * FACTORY_XP_DECAY_RATE * (1 - clampShare(decayReduction));
}

function decayFactoryXp(xp, decayReduction = 0) {
  const points = normalizeXp(xp);
  return Math.max(0, points - resolveFactoryXpDecay(points, decayReduction));
}

// discount: popust na cenu XP poena od inzenjera razvoja u fabrici.
function resolveFactoryInvestmentCost(points, discount = 0) {
  return Math.max(0, Number(points) || 0) * FACTORY_XP_POINT_COST * (1 - clampShare(discount));
}

function resolveFactoryBuildCost(existingFactoryCount = 0) {
  const count = Math.max(0, Math.floor(Number(existingFactoryCount) || 0));
  return FACTORY_BUILD_COST * (1 + FACTORY_BUILD_COST_STEP_RATIO * count);
}

// Napredak ka sledecem nivou i upozorenje da fabrika posle poteza pada nivo.
function resolveFactoryProgress(xp, decayReduction = 0) {
  const points = normalizeXp(xp);
  const level = resolveFactoryLevel(points);
  const levelXp = resolveFactoryLevelThreshold(level);
  const nextLevelXp = resolveFactoryLevelThreshold(level + 1);
  const xpDecay = resolveFactoryXpDecay(points, decayReduction);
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
// pa skuplji nivo daje vise radnika: 1500, 2250, 3750, 6000, 9000, ...
function resolveFactoryCapacity(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return FACTORY_BASE_WORKERS + FACTORY_WORKERS_PER_XP * resolveFactoryLevelThreshold(safeLevel);
}

function resolveFactoryCapacityGain(level) {
  return resolveFactoryCapacity(Math.max(1, Math.floor(Number(level) || 1)) + 1) - resolveFactoryCapacity(level);
}

// Profit je srazmeran popunjenosti: fabrika sa 90% radnika donosi 90% planiranog profita.
function resolveFactoryProfit(workers) {
  return Math.max(0, Number(workers) || 0) * FACTORY_PROFIT_PER_WORKER;
}

function resolveFactoryPlannedProfit(level) {
  return resolveFactoryProfit(resolveFactoryCapacity(level));
}

function resolveFactoryStaffingPercent(workers, level) {
  return Math.min(100, (Math.max(0, Number(workers) || 0) / resolveFactoryCapacity(level)) * 100);
}

export {
  FACTORY_BASE_WORKERS,
  FACTORY_BUILD_COST,
  FACTORY_BUILD_COST_STEP_RATIO,
  FACTORY_PROFIT_PER_WORKER,
  FACTORY_WORKERS_PER_XP,
  FACTORY_XP_DECAY_RATE,
  FACTORY_XP_POINT_COST,
  FACTORY_XP_STEP,
  MAX_FACTORY_XP_PER_ACTION,
  decayFactoryXp,
  resolveFactoryBuildCost,
  resolveFactoryCapacity,
  resolveFactoryCapacityGain,
  resolveFactoryInvestmentCost,
  resolveFactoryLevel,
  resolveFactoryLevelThreshold,
  resolveFactoryPlannedProfit,
  resolveFactoryProfit,
  resolveFactoryProgress,
  resolveFactoryStaffingPercent,
  resolveFactoryXpDecay
};
