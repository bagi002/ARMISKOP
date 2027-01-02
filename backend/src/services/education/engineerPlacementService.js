import { FACTORY_TYPE, placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';
import { loadDevelopmentWorkplaces } from '../developmentCompany/engineerWorkplaces.js';
import { resolveFactoryEngineerEffects, runJobMarketRound } from '../../../../shared/education/index.js';
import { resolveCityEconomy } from '../../models/simulationCityEconomyModel.js';
import { groupFactoriesByCity } from '../../models/simulationCityModel.js';
import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { listDiplomats } from '../../repositories/embassy/embassyRepository.js';
import { loadCityEconomyContext } from '../../repositories/simulationCityEconomyContextRepository.js';
import { listSimulationFactories } from '../../repositories/simulationCityRepository.js';
import { listStateLabels } from '../../repositories/simulationEducationStatsRepository.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { buildMarketPlaces } from '../educationTurn/marketPlaces.js';
import { listSimulationScienceCenters } from '../../repositories/science/scienceCenterRepository.js';
import { loadSciencePlaces } from '../science/sciencePlaces.js';
import { summarizeEmployedKinds, summarizeOpenSeats } from './engineerOpenings.js';

// Raspored inženjera države (REQ-SW-1448): svako je tačno na jednom mjestu, istim redom kao u registru inženjera.
function resolvePlace(engineer, { governmentIds, diplomatIds, factoryIds, centerIds, companyKeys }) {
  if (governmentIds.has(engineer.id)) return 'government';
  if (diplomatIds.has(engineer.id)) return 'diplomat';
  const inCenter = engineer.workplaceType === 'science' && centerIds.has(Number(engineer.workplaceId));
  return factoryIds.has(engineer.factoryId) || inCenter || companyKeys.has(placeKeyOf(engineer)) ? 'employed' : 'unemployed';
}

const factoryIdOf = (change) => change.offer.place.id;

const incomeOf = (city, factories, context) => {
  const { income } = resolveCityEconomy(city, factories, context);
  return income.taxIncome + income.factoryIncome + income.developmentIncome;
};

// Koliko bi prihod gradova države porastao kad slobodni uđu u fabrike, po istim pravilima kao u obračunu poteza.
async function resolveFactoryOffer({ simulationId, market, places, placeOf, owners, cities, context, factories }) {
  const confederationOf = await loadConfederationOfMembers(simulationId);
  const cityById = new Map(cities.map((city) => [city.id, city]));
  // random 1: računa se samo zapošljavanje slobodnih, bez slučajnih prelazaka zaposlenih.
  const { changes } = runJobMarketRound({
    engineers: market.map((engineer) => (placeOf.get(engineer.id) === 'unemployed'
      ? { ...engineer, factoryId: null, workplaceType: null, workplaceId: null } : engineer)),
    places,
    turnNumber: 0, random: () => 1,
    scopeOf: (stateId) => confederationOf.get(Number(stateId)) ?? Number(stateId)
  });
  const byId = new Map(market.map((engineer) => [engineer.id, engineer]));
  const hired = changes.filter((change) => owners.has(byId.get(change.engineerId).workStateId));
  if (!hired.length) return { count: 0, incomeGain: 0 };
  const newcomers = new Map();
  hired.filter((change) => change.offer.place.type === FACTORY_TYPE)
    .forEach((change) => newcomers.set(factoryIdOf(change), [...(newcomers.get(factoryIdOf(change)) ?? []), byId.get(change.engineerId)]));
  // Novi u razvojnoj kompaniji donose upravo ono što je procijenjeno za to mjesto.
  let incomeGain = hired.filter((change) => change.offer.place.type === 'development')
    .reduce((sum, change) => sum + change.offer.earnings, 0);
  for (const [cityId, before] of groupFactoriesByCity(factories)) {
    const city = cityById.get(cityId);
    if (!city || !owners.has(city.stateId) || !before.some((factory) => newcomers.has(factory.id))) continue;
    const after = before.map((factory) => (newcomers.has(factory.id)
      ? { ...factory, engineerEffects: resolveFactoryEngineerEffects([...factory.engineers, ...newcomers.get(factory.id)]) } : factory));
    incomeGain += incomeOf(city, after, context) - incomeOf(city, before, context);
  }
  // `elsewhere`: koliko ih ne ide u fabriku, nego u centar ili razvojnu kompaniju.
  const elsewhere = hired.filter((change) => change.offer.place.type !== FACTORY_TYPE).length;
  return { count: hired.length, incomeGain, ...(elsewhere ? { elsewhere } : null) };
}

async function buildEngineerPlacement({ simulationId, ownerIds, engineers, cities, map }) {
  const owners = new Set(ownerIds);
  const factories = await listSimulationFactories(simulationId);
  const places = {
    governmentIds: new Set((await listSimulationGovernmentPosts(simulationId)).map((post) => post.engineer.id)),
    diplomatIds: new Set((await listDiplomats(simulationId)).map((entry) => entry.engineer.id)),
    factoryIds: new Set(factories.map((factory) => factory.id)),
    centerIds: new Set((await listSimulationScienceCenters(simulationId)).map((center) => center.id)),
    companyKeys: new Set((await loadDevelopmentWorkplaces(simulationId, new Map())).keys())
  };
  const placeOf = new Map(engineers.map((engineer) => [engineer.id, resolvePlace(engineer, places)]));
  const own = engineers.filter((engineer) => owners.has(engineer.workStateId));
  const count = (place) => own.filter((engineer) => placeOf.get(engineer.id) === place).length;
  const counts = { government: count('government'), employed: count('employed'), diplomat: count('diplomat'), unemployed: count('unemployed') };
  const nameOf = new Map((await listStateLabels(simulationId)).map((state) => [state.id, state.name]));
  const market = engineers.filter((engineer) => ['employed', 'unemployed'].includes(placeOf.get(engineer.id)));
  const context = await loadCityEconomyContext(simulationId);
  const cityById = new Map(cities.map((city) => [city.id, city]));
  const workPlaces = [
    ...await buildMarketPlaces({ simulationId, cityById, map, bonusMap: context.governmentBonuses, engineers: market }),
    ...await loadSciencePlaces(simulationId)
  ];
  const free = own.filter((engineer) => placeOf.get(engineer.id) === 'unemployed');
  return {
    ...counts,
    byKind: summarizeEmployedKinds(own.filter((engineer) => placeOf.get(engineer.id) === 'employed')),
    openSeats: summarizeOpenSeats(workPlaces, market.filter((engineer) => placeOf.get(engineer.id) === 'employed'), owners),
    freeByProfession: free.reduce((sum, engineer) => (engineer.profession
      ? { ...sum, [engineer.profession]: (sum[engineer.profession] ?? 0) + 1 } : sum), {}),
    offer: counts.unemployed > 0
      ? await resolveFactoryOffer({ simulationId, market, places: workPlaces, placeOf, owners, cities, context, factories })
      : { count: 0, incomeGain: 0 },
    byState: ownerIds.length > 1
      ? ownerIds.map((stateId) => ({ stateId, name: nameOf.get(stateId) ?? '', count: own.filter((engineer) => engineer.workStateId === stateId).length }))
        .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'sr'))
      : []
  };
}

export { buildEngineerPlacement };
