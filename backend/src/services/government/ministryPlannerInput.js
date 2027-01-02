import { resolveUniversityUpkeep } from '../../../../shared/education/index.js';
import { STATE_EXPENSE, availableForExpense, resolveExpenseBudget } from '../../../../shared/economy/index.js';
import {
  resolveFactoryDecayReduction, resolveGovernmentCostFactors, scaleByBonus,
  summarizeInfrastructureLevels, summarizeLaborMarket
} from '../../../../shared/government/index.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { withDevelopmentInput } from '../developmentCompany/developmentPlannerInput.js';
import { loadNationGrowth, withNationInput } from '../nationality/nationGrowthService.js';
import { listPresentedCities } from '../simulationEconomyService.js';
import { loadScienceInput, presentCenters, summarizeScience } from '../science/scienceMinisterInput.js';

// Ulaz planera ministara (REQ-SW-312..314) iz prikazanih gradova drzave: gradovi, kasa ministarstva i (obrazovanje) odrzavanje.
const POT_EXPENSE = Object.freeze({
  industry: STATE_EXPENSE.FACTORY_INVESTMENT,
  infrastructure: STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT,
  education: STATE_EXPENSE.UNIVERSITY_INVESTMENT
});

function ownSharePercent(city, { compositions, nationalityByState }, stateId) {
  const composition = compositions?.get(city.id);
  if (!composition || city.population <= 0) return 100;
  const total = [...composition.values()].reduce((sum, value) => sum + value, 0);
  return total > 0 ? ((composition.get(nationalityByState?.get(stateId)) ?? 0) / total) * 100 : 100;
}

// Udio naroda grada racuna se prema titularnoj naciji vlasnika grada (i kod gradova clanica konfederacije).
function baseCity(city, context) {
  const stateId = Number(city.stateId);
  return {
    id: city.id,
    name: city.name,
    stateId,
    stateName: city.stateName ?? null,
    isCapital: Boolean(city.isCapital),
    population: city.population,
    unemploymentPercent: city.unemploymentPercent,
    employed: Number(city.employed) || 0,
    unemployed: Number(city.unemployed) || 0,
    jobCapacity: Number(city.jobCapacity) || 0,
    infrastructure: Number(city.infrastructure) || 0,
    isOccupied: Boolean(city.isOccupied),
    // Tehnologija (REQ-SW-1695): cijena nove fabrike i pad razvojnih kompanija u planovima ministara.
    buildCostFactor: city.constructionCostFactor ?? 1,
    decayFactor: city.decayFactor ?? 1,
    infrastructureDecayFactor: city.infrastructureDecayFactor ?? 1,
    ownSharePercent: ownSharePercent(city, context, stateId)
  };
}

const presentFactory = (factory, bonuses) => ({
  id: factory.id,
  engineerCount: factory.engineers?.length ?? 0,
  name: factory.name,
  xp: Number(factory.xp) || 0,
  level: factory.level,
  engineerEffects: factory.engineerEffects ?? {},
  technologyFactor: factory.technologyFactor ?? 1,
  automationShare: factory.automationShare ?? 0,
  energyDecayFactor: factory.energyDecayFactor ?? 1,
  engineers: factory.engineers ?? [],
  xpPointCost: factory.xpPointCost,
  decayReduction: resolveFactoryDecayReduction(factory.engineerEffects?.maintenance ?? 0, bonuses, factory.energyDecayFactor)
});

const presentUniversity = (university) => ({ id: university.id, name: university.name, xp: university.xp, level: university.level });

// Ono sto ministri u potezu mijenjaju: fabrike, infrastruktura i univerziteti gradova.
async function loadInvestedAssets(simulationId, ministry) {
  return {
    presentedCities: await listPresentedCities(simulationId),
    universities: ministry === 'education' ? await listSimulationUniversities(simulationId) : [],
    science: ministry === 'education' ? await loadScienceInput(simulationId) : null
  };
}

async function loadMinistryContext(simulationId, ministry) {
  return {
    simulationId,
    ...(await loadInvestedAssets(simulationId, ministry)),
    compositions: await loadCityCompositions(simulationId),
    nationalityByState: await loadStateNationalityMap(simulationId),
    confederationMembers: await loadConfederationMembers(simulationId),
    bonusMap: await loadSimulationGovernmentBonuses(simulationId)
  };
}

// Ponovo ucitava gradove koje je prethodni ministar u istom potezu vec mijenjao (REQ-SW-1519).
async function refreshMinistryContext(context, ministry) {
  return { ...context, ...(await loadInvestedAssets(context.simulationId, ministry)) };
}

// Ministri konfederacije ulazu u gradove svih clanica iz kasa konfederacije (REQ-SW-461).
function coveredCities(context, stateId) {
  const covered = new Set([stateId, ...(context.confederationMembers.get(stateId) ?? [])]);
  return context.presentedCities.filter((city) => covered.has(Number(city.stateId)));
}

function resolveMinistryPotKey(ministry) {
  return resolveExpenseBudget(POT_EXPENSE[ministry]);
}

async function loadMinistryPot(stateId, ministry) {
  const balances = await loadPotBalances(stateId);
  return balances ? availableForExpense(balances, POT_EXPENSE[ministry]) : 0;
}

// Trziste rada gradova koje ministri drzave pokrivaju (REQ-SW-522).
async function loadStateLaborMarket(simulationId, stateId) {
  const context = { presentedCities: await listPresentedCities(simulationId), confederationMembers: await loadConfederationMembers(simulationId) };
  return summarizeLaborMarket(coveredCities(context, Number(stateId)).map((city) => ({ ...city, isOccupied: Boolean(city.isOccupied) })));
}

// Prosjek infrastrukture za premijerov obrazac ciljeva (REQ-SW-1121).
async function loadStateInfrastructureLevels(simulationId, stateId) {
  const context = { presentedCities: await listPresentedCities(simulationId), confederationMembers: await loadConfederationMembers(simulationId) };
  return summarizeInfrastructureLevels(coveredCities(context, Number(stateId)).map((city) => ({
    infrastructure: city.infrastructure, isOccupied: Boolean(city.isOccupied)
  })));
}

// input = { cities, pot, upkeep? } za planMinistry (isti oblik u potezu i u odgovoru za UI).
async function buildMinistryInput(ministry, context, stateIdValue) {
  const stateId = Number(stateIdValue);
  const bonuses = bonusesOf(context.bonusMap, stateId);
  const own = coveredCities(context, stateId);
  const pot = await loadMinistryPot(stateId, ministry);
  if (ministry === 'industry') {
    const cities = own.map((city) => ({ ...baseCity(city, context), factories: city.factories.map((factory) => presentFactory(factory, bonuses)) }));
    return { pot, cities: await withDevelopmentInput(context.simulationId, own, cities) };
  }
  if (ministry === 'infrastructure') {
    const costFactor = resolveGovernmentCostFactors(bonuses).infrastructure;
    // Gradnja snižava cijenu infrastrukture, ne i cijenu sheme rođenih (ta ostaje na costFactor vlade).
    const input = { pot, cities: own.map((city) => ({ ...baseCity(city, context), costFactor: costFactor * (city.constructionCostFactor ?? 1) })) };
    return withNationInput(input, await loadNationGrowth(context.simulationId, stateId));
  }
  const science = await summarizeScience(context.science, stateId, own);
  const cities = own.map((city) => ({
    ...baseCity(city, context),
    universities: context.universities.filter((university) => university.cityId === city.id).map(presentUniversity),
    centers: presentCenters(context.science, city.id),
    science
  }));
  // Odrzavanje koje placa ova drzava: konfederacija samo za univerzitete koje je sama gradila (REQ-SW-737).
  const openCityIds = new Set(cities.filter((city) => !city.isOccupied).map((city) => city.id));
  const upkeep = context.universities
    .filter((university) => university.upkeepStateId === stateId && openCityIds.has(university.cityId))
    .reduce((sum, university) => sum + scaleByBonus(resolveUniversityUpkeep(university.level), bonuses, 'universityUpkeep'), 0);
  return { pot, upkeep, cities };
}

export {
  buildMinistryInput, coveredCities, loadMinistryContext, loadStateInfrastructureLevels, loadStateLaborMarket,
  refreshMinistryContext, resolveMinistryPotKey
};
