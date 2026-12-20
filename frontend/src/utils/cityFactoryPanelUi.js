import { resolveFactoryTone } from './cityEconomyUi';

const STATUS_LABEL_BY_TONE = Object.freeze({
  bad: 'Pada sljedećeg poteza',
  warn: 'Blizu pada nivoa',
  good: 'Stabilna'
});

function resolveFactoryStatus(factory) {
  const tone = resolveFactoryTone(factory);
  return { tone, label: STATUS_LABEL_BY_TONE[tone] };
}

// Nezaposlenost grada stoji uz fabrike, jer slobodni radnici popunjavaju nova radna mjesta (REQ-SW-1324).
function summarizeCityFactories(city) {
  const atRisk = city.factories.filter((factory) => resolveFactoryTone(factory) !== 'good').length;
  const levelTotal = city.factories.reduce((sum, factory) => sum + factory.level, 0);
  return {
    count: city.factories.length,
    averageLevel: city.factories.length > 0 ? levelTotal / city.factories.length : 0,
    employed: city.employed,
    jobCapacity: city.jobCapacity,
    staffingPercent: city.jobCapacity > 0 ? Math.min(100, (city.employed / city.jobCapacity) * 100) : 0,
    income: city.projectedFactoryIncome,
    xpDecay: city.factoryXpDecay,
    atRisk,
    unemployed: Math.max(Number(city.unemployed ?? 0), 0),
    unemploymentPercent: Number(city.unemploymentPercent ?? 0)
  };
}

// Profit je srazmeran popunjenosti radnih mesta: 600/1000 radnika = 60% punog profita (REQ-SW-114).
function resolveFactoryOutput(factory) {
  const planned = Number(factory.plannedProfit) || 0;
  const profit = Number(factory.profit) || 0;
  return {
    profitPercent: planned > 0 ? Math.min(100, (profit / planned) * 100) : 0,
    missingWorkers: Math.max(0, (Number(factory.capacity) || 0) - (Number(factory.workers) || 0)),
    lostProfit: Math.max(0, planned - profit),
    isFull: planned <= 0 || profit >= planned - 0.5
  };
}

export { resolveFactoryOutput, resolveFactoryStatus, summarizeCityFactories };
