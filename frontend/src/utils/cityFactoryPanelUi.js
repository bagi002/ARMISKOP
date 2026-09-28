import { resolveFactoryTone } from './cityEconomyUi';

const STATUS_LABEL_BY_TONE = Object.freeze({
  bad: 'Pada sledeceg poteza',
  warn: 'Blizu pada nivoa',
  good: 'Stabilna'
});

function resolveFactoryStatus(factory) {
  const tone = resolveFactoryTone(factory);
  return { tone, label: STATUS_LABEL_BY_TONE[tone] };
}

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
    atRisk
  };
}

export { resolveFactoryStatus, summarizeCityFactories };
