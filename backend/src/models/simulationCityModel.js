import {
  FACTORY_BUILD_COST,
  FACTORY_XP_POINT_COST,
  MAX_FACTORY_XP_PER_ACTION,
  MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
  OCCUPIED_CITY_INCOME_PENALTY,
  resolveCityIncome,
  resolveEmploymentAttraction,
  resolveOccupiedCityIncome,
  resolveFactoryBuildCost,
  resolveFactoryCapacity,
  resolveFactoryCapacityGain,
  resolveFactoryInvestmentCost,
  resolveFactoryLevel,
  resolveFactoryPlannedProfit,
  resolveFactoryProfit,
  resolveFactoryProgress,
  resolveFactoryStaffingPercent,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
} from '../../../shared/economy/index.js';

function mapCityRow(row) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    stateId: Number(row.state_id),
    stateName: row.state_name ?? null,
    stateColor: row.state_color ?? null,
    name: row.name,
    cell: Number(row.map_cell),
    isCapital: Number(row.is_capital) === 1,
    population: Number(row.population),
    infrastructure: Number(row.infrastructure),
    lastBirths: Number(row.last_births),
    lastDeaths: Number(row.last_deaths),
    lastTaxIncome: Number(row.last_tax_income),
    lastFactoryIncome: Number(row.last_factory_income),
    lastMigration: Number(row.last_migration ?? 0)
  };
}

// Nivo se uvek izvodi iz XP; kolona level je samo kopija radi citljivosti baze.
function mapFactoryRow(row) {
  const xp = Number(row.xp ?? 0);
  return {
    id: Number(row.id),
    cityId: Number(row.city_id),
    name: row.name,
    xp,
    level: resolveFactoryLevel(xp),
    lastWorkers: Number(row.last_workers),
    builtTurn: Number(row.built_turn)
  };
}

function groupFactoriesByCity(factories) {
  const byCity = new Map();
  factories.forEach((factory) => {
    if (!byCity.has(factory.cityId)) byCity.set(factory.cityId, []);
    byCity.get(factory.cityId).push(factory);
  });
  return byCity;
}

function presentFactory(factory, workers) {
  const progress = resolveFactoryProgress(factory.xp);
  return {
    ...factory,
    ...progress,
    capacity: resolveFactoryCapacity(progress.level),
    workers,
    staffingPercent: resolveFactoryStaffingPercent(workers, progress.level),
    plannedProfit: resolveFactoryPlannedProfit(progress.level),
    profit: resolveFactoryProfit(workers),
    nextLevelCost: resolveFactoryInvestmentCost(progress.xpToNextLevel),
    nextLevelCapacityGain: resolveFactoryCapacityGain(progress.level)
  };
}

// Grad sa procenom zaposlenosti i prihoda za sledeci potez.
// occupation: { isOccupied, officialStateId } - okupiran grad daje vlasniku (napadacu) umanjen prihod.
function presentCity(city, factories = [], occupation = {}) {
  const isOccupied = Boolean(occupation.isOccupied);
  const income = resolveOccupiedCityIncome(resolveCityIncome(city.population, factories), isOccupied);
  const presentedFactories = factories.map((factory, index) => presentFactory(factory, income.workersByFactory[index]));
  return {
    ...city,
    employed: income.employed,
    unemployed: income.unemployed,
    unemploymentPercent: income.unemploymentPercent,
    jobCapacity: income.capacity,
    infrastructureAttraction: resolveInfrastructureAttraction(city.infrastructure),
    employmentAttraction: resolveEmploymentAttraction(income.unemploymentPercent),
    projectedTaxIncome: income.taxIncome,
    projectedFactoryIncome: income.factoryIncome,
    isOccupied,
    occupiedFromStateId: isOccupied ? occupation.officialStateId : null,
    occupationPenalty: income.occupationPenalty,
    plannedFactoryIncome: presentedFactories.reduce((sum, factory) => sum + factory.plannedProfit, 0)
      * (isOccupied ? 1 - OCCUPIED_CITY_INCOME_PENALTY : 1),
    lastChange: city.lastBirths - city.lastDeaths + city.lastMigration,
    factoryCount: factories.length,
    factoryLevelTotal: presentedFactories.reduce((sum, factory) => sum + factory.level, 0),
    factoryXpDecay: presentedFactories.reduce((sum, factory) => sum + factory.xpDecay, 0),
    factories: presentedFactories
  };
}

// Ravna lista fabrika sa podacima grada i drzave (stranice drzave i svih fabrika).
function flattenCityFactories(cities) {
  return cities.flatMap((city) => city.factories.map((factory) => ({
    ...factory,
    cityName: city.name,
    cityIsCapital: city.isCapital,
    stateId: city.stateId,
    stateName: city.stateName,
    stateColor: city.stateColor
  })));
}

function presentFactoryLimits() {
  return {
    factoryBuildCost: FACTORY_BUILD_COST,
    factoryXpPointCost: FACTORY_XP_POINT_COST,
    maxFactoryXpPerAction: MAX_FACTORY_XP_PER_ACTION
  };
}

function presentCityCosts(city, factoryCount = 0) {
  return {
    ...presentFactoryLimits(),
    factoryBuildCost: resolveFactoryBuildCost(factoryCount),
    maxInfrastructurePointsPerAction: MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
    infrastructurePointCost: resolveInfrastructureInvestmentCost(city.infrastructure, city.population, 1)
  };
}

export {
  flattenCityFactories,
  groupFactoriesByCity,
  mapCityRow,
  mapFactoryRow,
  presentCity,
  presentCityCosts,
  presentFactoryLimits
};
