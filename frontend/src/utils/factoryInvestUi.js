import {
  resolveCityIncome, resolveFactoryEngineeredProfit, resolveFactoryJobs, resolveFactoryLevel, resolveFactoryLevelThreshold
} from './economyEngine.js';

// Učinak ulaganja u fabriku (REQ-SW-1453), istim pravilima kojima obračun raspoređuje radnike grada i računa dobit.
const totalOf = (values) => values.reduce((sum, value) => sum + value, 0);

function currentXp(factory) {
  return Number(factory.xp ?? resolveFactoryLevelThreshold(factory.level) + (Number(factory.xpIntoLevel) || 0));
}

// Bonus vlade i kazna okupacije su već u prikazanoj dobiti, pa se njihov odnos prenosi na procjenu.
function incomeScale(factory, rawProfit) {
  return rawProfit > 0 && Number.isFinite(Number(factory.profit)) ? Number(factory.profit) / rawProfit : 1;
}

// Rok povrata oduzima XP koji viši nivo troši svakog poteza. Prikazuje se samo kada dobit ide onome ko plaća, grad nije
// okupiran i računica je pozitivna; inače bi broj obmanuo igrača.
function resolvePayback({ cost, gain, upkeep, isPayerOwner, isOccupied }) {
  const net = gain - upkeep;
  if (!isPayerOwner || isOccupied || !(cost > 0) || !(net > 0)) return null;
  return Math.ceil(cost / net);
}

function resolveFactoryInvestEffect({ city, factory, points, cost, isPayerOwner = true }) {
  const factories = city.factories ?? [factory];
  const index = factories.findIndex(({ id }) => id === factory.id);
  const xp = currentXp(factory);
  const nextXp = xp + points;
  const level = Math.max(factory.level, resolveFactoryLevel(nextXp));
  const raised = { ...factory, level };
  const before = resolveCityIncome(city.population, factories);
  const after = resolveCityIncome(city.population, factories.map((entry) => (entry.id === factory.id ? raised : entry)));
  const scale = incomeScale(factory, resolveFactoryEngineeredProfit(factory, before.workersByFactory[index]));
  const decayRate = xp > 0 ? (Number(factory.xpDecay) || 0) / xp : 0;
  const held = resolveFactoryLevelThreshold(level);
  const gain = (totalOf(after.profitByFactory) - totalOf(before.profitByFactory)) * scale;
  const xpPrice = points > 0 ? cost / points : 0;
  return {
    level,
    xpToNextLevel: Math.ceil(resolveFactoryLevelThreshold(level + 1) - nextXp),
    jobs: { before: resolveFactoryJobs(factory), after: resolveFactoryJobs(raised) },
    workers: after.workersByFactory[index],
    profit: { before: before.profitByFactory[index] * scale, after: after.profitByFactory[index] * scale },
    // Kad u gradu nema dovoljno slobodnih ljudi, nova radna mjesta uzimaju radnike drugim fabrikama.
    cityGain: gain,
    keepXp: level > 1 && decayRate < 1 ? Math.max(0, Math.ceil(held / (1 - decayRate) - nextXp)) : 0,
    payback: level > factory.level
      ? resolvePayback({ cost, gain, upkeep: points * decayRate * xpPrice, isPayerOwner, isOccupied: Boolean(city.isOccupied) })
      : null
  };
}

export { currentXp, resolveFactoryInvestEffect };
