import {
  FACTORY_SEAT_TRANSITION_TURNS,
  resolveFactorySeatLimit,
  FACTORY_BUILD_COST,
  FACTORY_XP_POINT_COST,
  MAX_FACTORY_XP_PER_ACTION,
  MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
  OCCUPIED_CITY_INCOME_PENALTY,
  resolveEmploymentAttraction,
  resolveFactoryBuildCost,
  resolveFactoryCapacity,
  resolveFactoryCapacityGain,
  resolveFactoryInvestmentCost,
  resolveFactoryEngineeredProfit,
  resolveFactoryJobs,
  resolveFactoryLevel,
  resolveFactoryProgress,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
} from '../../../shared/economy/index.js';
import {
  resolveFactoryDecayReduction,
  resolveGovernmentCostFactors,
  scaleByBonus
} from '../../../shared/government/index.js';
import { NEUTRAL_TECHNOLOGY_EFFECTS } from '../../../shared/science/technologyEffects.js';
import { resolveCityEconomy } from './simulationCityEconomyModel.js';
import { presentDevelopmentCompany } from './developmentCompanyModel.js';
import { resolveComputingIncomeMultiplier } from './developmentComputingModel.js';
import { resolveCityPerks, resolveInfrastructureDecayFactor } from './developmentCityPerkModel.js';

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
    lastDevelopmentIncome: Number(row.last_development_income ?? 0),
    lastMigration: Number(row.last_migration ?? 0),
    lastWorldMigration: Number(row.last_world_migration ?? 0)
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

// Inzenjeri: racionalizacija smanjuje radna mesta, produktivnost dize profit, razvoj
// pojeftinjuje XP poen, a odrzavanje usporava pad XP-a. Vlada drzave (REQ-SW-308) dodaje svoje umanjenje.
function presentFactory(factory, workers, profit, bonuses = {}) {
  const effects = factory.engineerEffects ?? {};
  const progress = resolveFactoryProgress(factory.xp, resolveFactoryDecayReduction(effects.maintenance ?? 0, bonuses, factory.energyDecayFactor));
  const jobs = resolveFactoryJobs(factory);
  const costFactor = resolveGovernmentCostFactors(bonuses).factoryXp;
  return {
    ...factory,
    ...progress,
    baseCapacity: resolveFactoryCapacity(progress.level),
    capacity: jobs,
    workers,
    staffingPercent: jobs > 0 ? Math.min(100, (workers / jobs) * 100) : 0,
    plannedProfit: scaleByBonus(resolveFactoryEngineeredProfit(factory, jobs), bonuses, 'factoryProfit'),
    profit: profit ?? resolveFactoryEngineeredProfit(factory, workers),
    governmentXpCostFactor: costFactor,
    xpPointCost: resolveFactoryInvestmentCost(1, effects.development ?? 0) * costFactor,
    nextLevelCost: resolveFactoryInvestmentCost(progress.xpToNextLevel, effects.development ?? 0) * costFactor,
    nextLevelCapacityGain: resolveFactoryCapacityGain(progress.level)
  };
}

// Mjesta za inženjere (REQ-SW-1636) i koliko još traje prelaz za one preko limita.
function presentFactorySeats(factory, transition = {}) {
  const engineerSeats = resolveFactorySeatLimit(factory.level);
  const isOver = (factory.engineers?.length ?? 0) > engineerSeats;
  const start = transition.startTurn ?? transition.turnNumber ?? 0;
  const left = FACTORY_SEAT_TRANSITION_TURNS - ((transition.turnNumber ?? 0) - start);
  return { engineerSeats, seatTransitionTurns: isOver && left > 0 ? left : 0 };
}

// Grad sa procenom zaposlenosti i prihoda za sledeci potez.
// context: { map, compositions, nationalityByState, exilesByNationality } - okupiran grad daje vlasniku (napadacu) umanjen prihod
// (osim uz vecinu stanovnika njegove nacionalnosti), a deo poreza ide vladama u egzilu.
function presentCity(city, factories = [], context = {}) {
  const { occupation, income, factories: equipped } = resolveCityEconomy(city, factories, context);
  const { isOccupied, penaltyApplied } = occupation;
  const bonuses = context.governmentBonuses?.get(Number(city.stateId)) ?? {};
  const technology = context.technologyEffects?.(city.stateId) ?? NEUTRAL_TECHNOLOGY_EFFECTS;
  const presentedFactories = equipped.map((factory, index) => ({
    ...presentFactory(factory, income.workersByFactory[index], income.profitByFactory[index], bonuses),
    ...presentFactorySeats(factory, context.seatTransition),
    ministerInvestment: context.ministerInvestments?.get(factory.id) ?? null
  }));
  return {
    ...city,
    governmentCostFactors: resolveGovernmentCostFactors(bonuses),
    constructionCostFactor: technology.constructionCostFactor,
    developmentPerks: resolveCityPerks(context.developmentCompanies?.get(city.id), { isOccupied }),
    infrastructureDecayFactor: resolveInfrastructureDecayFactor(context.developmentCompanies?.get(city.id), { isOccupied }),
    decayFactor: technology.decayFactor,
    governmentIncomeBonus: income.governmentBonus ?? 0,
    employed: income.employed,
    unemployed: income.unemployed,
    unemploymentPercent: income.unemploymentPercent,
    jobCapacity: income.capacity,
    infrastructureAttraction: resolveInfrastructureAttraction(city.infrastructure),
    employmentAttraction: resolveEmploymentAttraction(income.unemploymentPercent),
    projectedTaxIncome: income.taxIncome,
    projectedFactoryIncome: income.factoryIncome,
    projectedDevelopmentIncome: income.developmentIncome,
    isOccupied,
    occupiedFromStateId: isOccupied ? occupation.officialStateId : null,
    occupationPenalty: income.occupationPenalty,
    occupationPenaltyExempt: isOccupied && !penaltyApplied,
    diasporaTaxIncome: income.diasporaTax,
    plannedFactoryIncome: presentedFactories.reduce((sum, factory) => sum + factory.plannedProfit, 0)
      * (penaltyApplied ? 1 - OCCUPIED_CITY_INCOME_PENALTY : 1),
    lastChange: city.lastBirths - city.lastDeaths + city.lastMigration,
    factoryCount: factories.length,
    factoryLevelTotal: presentedFactories.reduce((sum, factory) => sum + factory.level, 0),
    factoryXpDecay: presentedFactories.reduce((sum, factory) => sum + factory.xpDecay, 0),
    factories: presentedFactories,
    developmentCompanies: (context.developmentCompanies?.get(city.id) ?? []).map((company) => presentDevelopmentCompany(company, {
      isOccupied, computing: resolveComputingIncomeMultiplier(Number(city.stateId), context), decayFactor: technology.decayFactor
    }))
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
  const constructionFactor = city.constructionCostFactor ?? 1;
  const infrastructureFactor = (city.governmentCostFactors?.infrastructure ?? 1) * constructionFactor;
  return {
    ...presentFactoryLimits(),
    factoryBuildCost: resolveFactoryBuildCost(factoryCount) * constructionFactor,
    maxInfrastructurePointsPerAction: MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
    infrastructurePointCost: resolveInfrastructureInvestmentCost(city.infrastructure, city.population, 1) * infrastructureFactor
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
