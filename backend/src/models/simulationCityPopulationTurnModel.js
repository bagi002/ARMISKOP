import {
  allocateBirths,
  buildMigrationChannels,
  compositionTotal,
  planUprisingMigration,
  rebelStateIdsOf,
  reconcileComposition,
  resolveCityDeaths,
  resolveNationalityTurn
} from '../../../shared/economy/index.js';
import { applyAssimilation, bonusFactor, bonusValue } from '../../../shared/government/index.js';
import { resolveMortalityFactor } from './developmentCityPerkModel.js';

const WORLD_CHANNEL = 2;
const UPRISING_CHANNEL = 4;

function sumChannel(flows, key, index) {
  return flows.reduce((sum, flow) => sum + flow[key][index], 0);
}

// Stanovnistvo poteza po nacionalnosti (REQ-SW-209, REQ-SW-210): umrli srazmerno sastavu, selidbe unutar drzave,
// iz okupacije, svetska i ratna (sve cuvaju nacionalnost), rodjeni po shemi grada (REQ-SW-642; bez sheme = 100%
// titularna zvanicnog vlasnika). nationalityByState: Map(stateId -> titularna nacionalnost).
// Novi broj stanovnika je zbir nacionalnosti. Sve se racuna na stanju pre promena poteza.
// Vlada drzave koja drzi grad (REQ-SW-308): Urbanista (privlacnost), Demograf (manje iseljenih),
// Red i mir (manji egzodus iz okupiranog grada) i Integrator (asimilacija u gradovima koje drzava zvanicno drzi).
// Rat iz ustanka (insurgencies, REQ-SW-884) dodaje peti kanal: razmjena naroda izmedju ustanika i napadnute drzave.
function resolveCityPopulationTurn({
  cities, incomes, occupations, births, compositionsByCityId, nationalityByState, birthSharesByCityId = new Map(), turnNumber = 0,
  warStatuses = new Map(), governmentBonuses = new Map(), insurgencies = [], technologyEffects = null, developmentCompanies = null
}) {
  const homes = cities.map((city, index) => occupations[index].officialStateId ?? city.stateId);
  const bonusesOf = (city) => governmentBonuses.get(Number(city.stateId)) ?? {};
  const rebels = rebelStateIdsOf(insurgencies);
  // Medicina države i medicinska oprema grada (REQ-SW-1722); rođeni se i dalje računaju iz smrti bez njih.
  const deaths = cities.map((city, index) => resolveCityDeaths(city.population, resolveMortalityFactor(
    technologyEffects?.(city.stateId).mortalityFactor, developmentCompanies?.get(city.id), occupations[index]
  )));
  const { worldAveragePercent, channels } = buildMigrationChannels(cities.map((city, index) => ({
    stateId: city.stateId,
    population: city.population,
    unemployed: incomes[index].unemployed,
    isOccupied: occupations[index].isOccupied,
    homeStateId: occupations[index].officialStateId,
    income: incomes[index].taxIncome + incomes[index].factoryIncome + (incomes[index].developmentIncome ?? 0),
    warStatus: warStatuses.get(Number(city.stateId)) ?? null,
    homeWarStatus: warStatuses.get(Number(homes[index])) ?? null,
    attraction: bonusFactor(bonusesOf(city), 'cityAttraction'),
    emigrationFactor: bonusFactor(bonusesOf(city), 'populationEmigration'),
    exodusFactor: rebels.has(Number(city.stateId)) ? 0 : bonusFactor(bonusesOf(city), 'occupationExodus')
  })));
  const homeNationalities = cities.map((city, index) =>
    nationalityByState.get(Number(homes[index])) ?? nationalityByState.get(Number(city.stateId)));
  const compositions = cities.map((city, index) =>
    reconcileComposition(compositionsByCityId.get(city.id) ?? new Map(), city.population, homeNationalities[index]));
  const birthCompositions = cities.map((city, index) => allocateBirths(
    births[index],
    birthSharesByCityId.get(city.id) ?? new Map([[homeNationalities[index], 100]]),
    { turnNumber, cityId: city.id }
  ));
  channels.push(planUprisingMigration(
    cities.map((city, index) => ({ stateId: city.stateId, population: city.population, isOccupied: occupations[index].isOccupied })),
    compositions, insurgencies
  ));
  const turn = resolveNationalityTurn({ compositions, deaths, birthCompositions, channels });
  const assimilated = cities.map((city, index) => {
    if (occupations[index].isOccupied) return 0;
    const result = applyAssimilation(turn.compositions[index], nationalityByState.get(Number(city.stateId)), bonusValue(bonusesOf(city), 'assimilation'));
    turn.compositions[index] = result.composition;
    return result.assimilated;
  });

  return {
    worldAveragePercent,
    cities: cities.map((city, index) => {
      const emigrants = sumChannel(turn.flows, 'emigrants', index);
      const immigrants = sumChannel(turn.flows, 'immigrants', index);
      const world = turn.flows[WORLD_CHANNEL];
      return {
        deaths: deaths[index],
        assimilated: assimilated[index],
        composition: turn.compositions[index],
        population: compositionTotal(turn.compositions[index]),
        migration: {
          emigrants,
          immigrants,
          net: immigrants - emigrants,
          worldEmigrants: world.emigrants[index],
          worldNet: world.immigrants[index] - world.emigrants[index],
          uprisingNet: turn.flows[UPRISING_CHANNEL].immigrants[index] - turn.flows[UPRISING_CHANNEL].emigrants[index]
        }
      };
    })
  };
}

export { resolveCityPopulationTurn };
