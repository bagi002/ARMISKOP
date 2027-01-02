import { resolveFactoryCapacity, resolveFactoryProfit } from './factoryPolicy.js';

const TAX_PER_UNEMPLOYED = 1;
const TAX_PER_EMPLOYED = 2;

function engineerShare(factory, key) {
  return Math.max(0, Math.min(0.95, Number(factory.engineerEffects?.[key]) || 0));
}

// Udio radnih mjesta koja ostaju posle racionalizacije i automatizacije grada (REQ-SW-1721).
function resolveFactoryJobShare(factory) {
  return (1 - engineerShare(factory, 'rationalization')) * (1 - Math.max(0, Math.min(0.5, Number(factory.automationShare) || 0)));
}

// Racionalizacija i automatizacija smanjuju broj radnih mesta fabrike za isti puni ucinak.
function resolveFactoryJobs(factory) {
  return Math.round(resolveFactoryCapacity(factory.level) * resolveFactoryJobShare(factory));
}

// Profit racuna radnike kao da ih ima workers / (1 - R) (najvise kapacitet), po zaradi radnika tog nivoa,
// pa uvecava za produktivnost i za tehnologiju industrije drzave (REQ-SW-1615).
function resolveFactoryEngineeredProfit(factory, workers) {
  const capacity = resolveFactoryCapacity(factory.level);
  const effective = Math.min(capacity, Math.max(0, workers) / resolveFactoryJobShare(factory));
  return resolveFactoryProfit(effective, factory.level) * (1 + engineerShare(factory, 'productivity')) * (Number(factory.technologyFactor) || 1);
}

// factories: [{ level, engineerEffects? }]; vraca radnike i profit po fabrici istim redosledom.
function resolveCityEmployment(population, factories = []) {
  const residents = Math.max(0, Math.floor(Number(population) || 0));
  const capacities = factories.map(resolveFactoryJobs);
  const demand = capacities.reduce((sum, capacity) => sum + capacity, 0);
  const ratio = demand > residents && demand > 0 ? residents / demand : 1;
  const workersByFactory = capacities.map((capacity) => Math.floor(capacity * ratio));
  const employed = workersByFactory.reduce((sum, workers) => sum + workers, 0);
  const profitByFactory = factories.map((factory, index) => resolveFactoryEngineeredProfit(factory, workersByFactory[index]));

  return { employed, unemployed: residents - employed, workersByFactory, profitByFactory, capacity: demand };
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
  const factoryIncome = employment.profitByFactory.reduce((sum, profit) => sum + profit, 0);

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
  resolveFactoryEngineeredProfit,
  resolveFactoryJobs,
  resolveUnemploymentPercent
};
