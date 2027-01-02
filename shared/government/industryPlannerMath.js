import {
  FACTORY_XP_DECAY_RATE,
  resolveFactoryLevel,
  resolveFactoryLevelThreshold
} from '../economy/factoryPolicy.js';
import { resolveCityIncome, resolveFactoryJobs } from '../economy/employmentPolicy.js';
import { resolveFactoryEngineerEffects } from '../education/engineerSkillPolicy.js';

// Racun planera ministra industrije (REQ-SW-312): XP za cuvanje/dizanje nivoa i dobit grada.
function effectiveDecayRate(factory) {
  const reduction = Math.max(0, Math.min(0.95, Number(factory.decayReduction) || 0));
  return FACTORY_XP_DECAY_RATE * (1 - reduction);
}

// XP posle kog fabrika posle pada XP-a u ovom potezu i dalje ne pada nivo ni u sledecem potezu,
// pa ne dobija oznaku "pada nivo" (dropsNextTurn iz resolveFactoryProgress).
function xpToHoldLevel(factory, level) {
  const keep = 1 - effectiveDecayRate(factory);
  const target = resolveFactoryLevelThreshold(level) / (keep * keep);
  return Math.max(0, Math.ceil(target - factory.xp + 1e-6));
}

function dropsThisTurn(factory) {
  return factory.level > 1 && factory.xp * (1 - effectiveDecayRate(factory)) < resolveFactoryLevelThreshold(factory.level);
}

function xpToKeepLevel(factory) {
  return factory.level > 1 ? xpToHoldLevel(factory, factory.level) : 0;
}

function xpToSafeLevelUp(factory) {
  return Math.max(1, xpToHoldLevel(factory, factory.level + 1));
}

function investmentCost(factory, xp) {
  return Math.max(0, xp) * factory.xpPointCost;
}

function cityIncome(city) {
  const income = resolveCityIncome(city.population, city.factories);
  return income.taxIncome + income.factoryIncome;
}

function cityUnemployment(city) {
  const income = resolveCityIncome(city.population, city.factories);
  return { unemployed: income.unemployed, percent: income.unemploymentPercent };
}

function withLevel(factory, level) {
  return { ...factory, level };
}

// Viši nivo otvara jedno mjesto za inženjera (REQ-SW-1639): ako neko čeka posao, i on ulazi u procjenu.
function withExtraEngineer(factory, engineer) {
  if (!engineer) return factory;
  const engineers = [...(factory.engineers ?? []), engineer];
  return { ...factory, engineers, engineerEffects: resolveFactoryEngineerEffects(engineers) };
}

// Dodatni prihod grada po potezu kada fabrika dobije jos jedan nivo.
function levelUpGain(city, factory) {
  const before = cityIncome(city);
  const after = cityIncome({
    ...city,
    factories: city.factories.map((entry) => (entry === factory ? withExtraEngineer(withLevel(entry, entry.level + 1), city.spareEngineers?.[0]) : entry))
  });
  return Math.max(0, after - before);
}

// Koliko potez donosi sljedeći nivo kad se oduzme trajno čuvanje XP-a (REQ-SW-1523); nivo koji se ne isplati ministar ne diže.
function levelUpNetGain(city, factory) {
  const step = resolveFactoryLevelThreshold(factory.level + 1) - resolveFactoryLevelThreshold(factory.level);
  return levelUpGain(city, factory) - step * factory.xpPointCost * effectiveDecayRate(factory);
}

function levelUpJobs(factory) {
  return resolveFactoryJobs(withLevel(factory, factory.level + 1)) - resolveFactoryJobs(factory);
}

function jobsLostOnDrop(factory) {
  return resolveFactoryJobs(factory) - resolveFactoryJobs(withLevel(factory, factory.level - 1));
}

function applyXp(factory, xp) {
  factory.xp += xp;
  factory.level = resolveFactoryLevel(factory.xp);
}

export {
  applyXp,
  cityUnemployment,
  dropsThisTurn,
  effectiveDecayRate,
  investmentCost,
  jobsLostOnDrop,
  levelUpGain,
  levelUpJobs,
  levelUpNetGain,
  withExtraEngineer,
  xpToKeepLevel,
  xpToSafeLevelUp
};
