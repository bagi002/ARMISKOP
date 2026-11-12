import {
  buildMigrationChannels,
  compositionTotal,
  reconcileComposition,
  resolveCityDeaths,
  resolveNationalityTurn
} from '../../../shared/economy/index.js';
import { applyAssimilation, bonusFactor, bonusValue } from '../../../shared/government/index.js';

const WORLD_CHANNEL = 2;

function sumChannel(flows, key, index) {
  return flows.reduce((sum, flow) => sum + flow[key][index], 0);
}

// Stanovnistvo poteza po nacionalnosti (REQ-SW-209, REQ-SW-210): umrli srazmerno sastavu, selidbe unutar drzave,
// iz okupacije, svetska i ratna (sve cuvaju nacionalnost), rodjeni kao nacionalnost zvanicnog vlasnika grada.
// Novi broj stanovnika je zbir nacionalnosti. Sve se racuna na stanju pre promena poteza.
// Vlada drzave koja drzi grad (REQ-SW-308): Urbanista (privlacnost), Demograf (manje iseljenih),
// Red i mir (manji egzodus iz okupiranog grada) i Integrator (asimilacija u gradovima koje drzava zvanicno drzi).
function resolveCityPopulationTurn({
  cities, incomes, occupations, births, compositionsByCityId, warStatuses = new Map(), governmentBonuses = new Map()
}) {
  const homes = cities.map((city, index) => occupations[index].officialStateId ?? city.stateId);
  const bonusesOf = (city) => governmentBonuses.get(Number(city.stateId)) ?? {};
  const deaths = cities.map((city) => resolveCityDeaths(city.population));
  const { worldAveragePercent, channels } = buildMigrationChannels(cities.map((city, index) => ({
    stateId: city.stateId,
    population: city.population,
    unemployed: incomes[index].unemployed,
    isOccupied: occupations[index].isOccupied,
    homeStateId: occupations[index].officialStateId,
    income: incomes[index].taxIncome + incomes[index].factoryIncome,
    warStatus: warStatuses.get(Number(city.stateId)) ?? null,
    homeWarStatus: warStatuses.get(Number(homes[index])) ?? null,
    attraction: bonusFactor(bonusesOf(city), 'cityAttraction'),
    emigrationFactor: bonusFactor(bonusesOf(city), 'populationEmigration'),
    exodusFactor: bonusFactor(bonusesOf(city), 'occupationExodus')
  })));
  const compositions = cities.map((city, index) =>
    reconcileComposition(compositionsByCityId.get(city.id) ?? new Map(), city.population, homes[index]));
  const turn = resolveNationalityTurn({ compositions, deaths, births, birthNationalities: homes, channels });
  const assimilated = cities.map((city, index) => {
    if (occupations[index].isOccupied) return 0;
    const result = applyAssimilation(turn.compositions[index], city.stateId, bonusValue(bonusesOf(city), 'assimilation'));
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
          worldNet: world.immigrants[index] - world.emigrants[index]
        }
      };
    })
  };
}

export { resolveCityPopulationTurn };
