import { formatPopulation } from './cityEconomyUi';

function describeRadiusRule(rule) {
  if (!rule) return '';
  const steps = rule.steps.map((step) => `do ${formatPopulation(step.maxPopulation)} sunarodnika ${step.radius} prsten${step.radius === 1 ? '' : 'a'}`);
  return `${steps.join(', ')}, preko toga ${rule.maxRadius} prstena (najviše ${3 * rule.maxRadius * (rule.maxRadius + 1) + 1} ćelija po gradu).`;
}

function summarizeTarget(target) {
  return {
    cityCount: target.cities.length,
    population: target.cities.reduce((sum, city) => sum + city.population, 0),
    largest: target.cities[0] ?? null
  };
}

export { describeRadiusRule, summarizeTarget };
