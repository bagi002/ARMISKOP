import { MAX_INFRASTRUCTURE_POINTS_PER_ACTION, resolveGdpPerCapita } from '../../../shared/economy/index.js';
import { combatCategories } from '../combat/combatCategories.js';
import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { listStateArmies } from '../repositories/simulationStateArmyRepository.js';
import { flattenCityFactories, presentFactoryLimits } from '../models/simulationCityModel.js';
import { findEconomyState } from '../repositories/simulationEconomyReadRepository.js';
import { loadStateNationalitySummary } from './nationality/stateNationalitySummary.js';
import { loadStateTurnIncomes } from '../repositories/simulationStateIncomeRepository.js';
import { listExileStateIds } from '../repositories/simulationCityEconomyContextRepository.js';
import { findSimulationMap } from '../repositories/simulationMapRepository.js';
import { resolveGovernmentCostFactors } from '../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from '../repositories/simulationGovernmentBonusRepository.js';
import { findSimulationTurnNumber } from '../repositories/simulationCityRepository.js';
import { listSimulationUniversities } from '../repositories/simulationUniversityRepository.js';
import { buildStateEducation } from './education/stateEducationService.js';
import { listPresentedCities, loadEconomySimulation, summarizeState, withoutFactories } from './simulationEconomyService.js';
import { notFoundError } from './warErrors.js';
import { applyConfederationCapital } from '../models/confederationCapitalModel.js';
import { parsePositiveInteger } from './simulationEconomyValidation.js';

async function loadStateOrThrow(simulationId, stateIdValue) {
  const state = await findEconomyState(simulationId, parsePositiveInteger(stateIdValue, 'ID države'));
  if (!state) throw notFoundError('Država nije pronađena u ovoj simulaciji.', 'state_not_found');
  return state;
}

// Gradovi drzave (za konfederaciju: gradovi njenih clanica, sa jednim glavnim gradom konfederacije) sa fabrikama.
async function listStateCities(simulationId, state) {
  const ownerIds = new Set(state.isConfederation
    ? [state.id, ...state.members.map((member) => member.id)]
    : [state.id]);
  const cities = (await listPresentedCities(simulationId)).filter((city) => ownerIds.has(city.stateId));
  return state.isConfederation ? applyConfederationCapital(cities, state.confederationCapitalCityId) : cities;
}

// Zbir naoruzanja po kategoriji preko svih vojski (svaka kategorija je prisutna, i sa 0 komada).
function summarizeArmyCategories(armies) {
  return combatCategories.map((key) => armies.reduce((sum, army) => ({
    ...sum,
    quantity: sum.quantity + (army.categories[key]?.quantity ?? 0),
    points: sum.points + (army.categories[key]?.points ?? 0)
  }), { key, label: armyCategoryLabelByValue[key] ?? key, quantity: 0, points: 0 }));
}

function enrichCityTileStats(cities, allCities, universities) {
  const maxInfrastructureInSimulation = allCities.reduce(
    (max, city) => Math.max(max, Number(city.infrastructure) || 0),
    0
  );
  const uniByCity = new Map();
  for (const university of universities) {
    const cityId = Number(university.cityId);
    const entry = uniByCity.get(cityId) ?? { universityCount: 0, universityLevelTotal: 0 };
    entry.universityCount += 1;
    entry.universityLevelTotal += Number(university.level) || 0;
    uniByCity.set(cityId, entry);
  }
  return cities.map((city) => ({
    ...city,
    maxInfrastructureInSimulation,
    universityCount: uniByCity.get(Number(city.id))?.universityCount ?? 0,
    universityLevelTotal: uniByCity.get(Number(city.id))?.universityLevelTotal ?? 0
  }));
}

async function buildStateRecord(simulation, state) {
  const presentedCities = await listStateCities(simulation.id, state);
  const armyOwnerIds = [state.id, ...state.members.map((member) => member.id)];
  const armies = await listStateArmies(simulation.id, armyOwnerIds);
  const factories = flattenCityFactories(presentedCities);
  const allPresented = await listPresentedCities(simulation.id);
  const universities = await listSimulationUniversities(simulation.id);
  const cities = enrichCityTileStats(presentedCities.map(withoutFactories), allPresented, universities);
  const summary = summarizeState({}, presentedCities);
  const { incomes } = await loadStateTurnIncomes(simulation.id);
  const incomeEntry = incomes.get(state.id) ?? null;
  const turnIncome = incomeEntry?.grossIncome ?? null;
  const exileStateIds = await listExileStateIds(simulation.id, await findSimulationMap(simulation.id));
  return {
    simulation,
    state: {
      ...state,
      ...summary,
      cityCount: cities.length,
      decliningFactoryCount: factories.filter((factory) => factory.dropsNextTurn).length,
      lastChange: cities.reduce((sum, city) => sum + city.lastChange, 0),
      turnIncome,
      turnIncomeBreakdown: incomeEntry ? {
        territoryIncome: incomeEntry.territoryIncome,
        taxIncome: incomeEntry.taxIncome,
        factoryIncome: incomeEntry.factoryIncome,
        developmentIncome: incomeEntry.developmentIncome,
        diasporaIncome: incomeEntry.diasporaIncome,
        confederationIncome: incomeEntry.confederationIncome
      } : null,
      isExile: exileStateIds.has(state.id),
      gdpPerCapita: resolveGdpPerCapita(incomeEntry?.gdp ?? null, summary.population),
      governmentCostFactors: resolveGovernmentCostFactors(await loadStateGovernmentBonuses(state.id)),
      canManage: !state.isConfederation && !state.isUnEntity,
      canChangeCapital: !state.isUnEntity,
      canInvestMembers: state.isConfederation && !state.isUnEntity
    },
    nationalities: await loadStateNationalitySummary(simulation.id, state.id, {
      isConfederation: Boolean(state.isConfederation)
    }),
    education: await buildStateEducation(
      simulation.id,
      state.isConfederation ? state.members.map((member) => member.id) : [state.id],
      incomes,
      await findSimulationTurnNumber(simulation.id),
      state.isConfederation ? [state.id, ...state.members.map((member) => member.id)] : [state.id]
    ),
    limits: { maxInfrastructurePointsPerAction: MAX_INFRASTRUCTURE_POINTS_PER_ACTION, ...presentFactoryLimits() },
    cities,
    factories,
    armies,
    armyCategories: summarizeArmyCategories(armies),
    armyPoints: armies.reduce((sum, army) => sum + army.points, 0),
    armySoldiers: armies.reduce((sum, army) => sum + army.soldiers, 0),
    armyFormationSoldiers: armies.reduce((sum, army) => sum + army.formationSoldiers, 0)
  };
}

async function getSimulationStateRecord(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  return buildStateRecord(simulation, await loadStateOrThrow(simulation.id, stateIdValue));
}

export { buildStateRecord, getSimulationStateRecord, listStateCities, loadStateOrThrow };
