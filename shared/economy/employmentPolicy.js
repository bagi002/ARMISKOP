import { resolveFactoryCapacity, resolveFactoryProfit } from './factoryPolicy.js';

const TAX_PER_UNEMPLOYED = 1;
const TAX_PER_EMPLOYED = 2;

// factories: [{ level }]; vraca radnike po fabrici istim redosledom.
function resolveCityEmployment(population, factories = []) {
  const residents = Math.max(0, Math.floor(Number(population) || 0));
  const capacities = factories.map((factory) => resolveFactoryCapacity(factory.level));
  const demand = capacities.reduce((sum, capacity) => sum + capacity, 0);
  const ratio = demand > residents && demand > 0 ? residents / demand : 1;
  const workersByFactory = capacities.map((capacity) => Math.floor(capacity * ratio));
  const employed = workersByFactory.reduce((sum, workers) => sum + workers, 0);

  return { employed, unemployed: residents - employed, workersByFactory, capacity: demand };
}

function resolveCityTax(employed, unemployed) {
  return employed * TAX_PER_EMPLOYED + unemployed * TAX_PER_UNEMPLOYED;
}

function resolveUnemploymentPercent(employed, unemployed) {
  const total = employed + unemployed;
  return total > 0 ? (unemployed / total) * 100 : 0;
}

// Procena prihoda grada u sledecem potezu (porez + profit fabrika).
function resolveCityIncome(population, factories = []) {
  const employment = resolveCityEmployment(population, factories);
  const factoryIncome = employment.workersByFactory.reduce((sum, workers) => sum + resolveFactoryProfit(workers), 0);

  return {
    ...employment,
    taxIncome: resolveCityTax(employment.employed, employment.unemployed),
    factoryIncome,
    unemploymentPercent: resolveUnemploymentPercent(employment.employed, employment.unemployed)
  };
}

export {
  TAX_PER_EMPLOYED,
  TAX_PER_UNEMPLOYED,
  resolveCityEmployment,
  resolveCityIncome,
  resolveCityTax,
  resolveUnemploymentPercent
};
