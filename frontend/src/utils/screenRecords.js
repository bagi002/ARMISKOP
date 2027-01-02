import { fetchSimulationBattleDetail } from '../api/simulationBattlesApi.js';
import { fetchChronicleArchive, fetchChronicleEdition, fetchLatestChronicle, fetchStateMilestones } from '../api/simulationChronicleApi.js';
import { fetchCompany, fetchIndustry } from '../api/simulationCompaniesApi.js';
import { fetchConfederationBudgetRequests } from '../api/confederationBudgetRequestApi.js';
import { fetchDemandRules } from '../api/demandRulesApi.js';
import { fetchDiplomacy, fetchStateComparison, fetchStateRelations, fetchStateThreats } from '../api/simulationDiplomacyApi.js';
import { fetchSimulationCity, fetchSimulationEconomy, fetchSimulationFactories, fetchSimulationStateEconomy } from '../api/simulationEconomyApi.js';
import { fetchSimulationEngineers, fetchDevelopmentCompanies, fetchSimulationUniversities } from '../api/simulationEducationApi.js';
import { fetchEmbassy } from '../api/simulationEmbassyApi.js';
import { fetchGeneral } from '../api/simulationGeneralApi.js';
import { fetchMandate, fetchMinistryDirective, fetchStateGovernment, fetchStatePendingDecisions } from '../api/simulationGovernmentApi.js';
import { fetchStateGuerrilla } from '../api/simulationGuerrillaApi.js';
import { fetchKinSupport } from '../api/simulationKinSupportApi.js';
import { fetchSimulationMap } from '../api/simulationMapApi.js';
import { fetchContracts, fetchMarketOffers, fetchMarketOverview, fetchNegotiations, fetchTenderLimits, fetchTenders } from '../api/simulationProcurementApi.js';
import { fetchArmyBudgets, fetchArmyShortages, fetchConfederationRules, fetchStateFinances } from '../api/simulationStateFinanceApi.js';
import { fetchIndustryStatistics, fetchSimulationStatistics, fetchStateIndicators } from '../api/simulationStatisticsApi.js';
import { fetchStateUprising } from '../api/simulationUprisingApi.js';
import { fetchSimulationWarDetail, fetchSimulationWars } from '../api/simulationWarsApi.js';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi.js';

// Podaci ekrana koji se pamte (REQ-SW-1420): isto ime koriste ekran, najava pokazivačem i zadržavanje prethodnog ekrana.
const define = (name, load) => (simulationId, ...ids) => ({
  key: `/simulations/${simulationId}/${name}${ids.map((id) => `/${id ?? ''}`).join('')}`,
  simulationId,
  load: () => load(simulationId, ...ids)
});

async function loadMarket(simulationId, stateId) {
  const [offersData, negotiations, overview] = await Promise.all([
    fetchMarketOffers(simulationId, stateId || null),
    fetchNegotiations(simulationId, stateId ? { stateId } : {}),
    fetchMarketOverview(simulationId, stateId || null)
  ]);
  return { offersData, negotiations: negotiations ?? [], overview };
}

const loadForeignState = (simulationId, stateId) => Promise.all([
  fetchSimulationById(simulationId),
  fetchDiplomacy(simulationId, { publicOnly: true }),
  fetchStateRelations(simulationId, stateId)
]);

const screenRecords = Object.freeze({
  simulation: define('partija', (simulationId) => fetchSimulationById(simulationId)),
  map: define('mapa', (simulationId) => fetchSimulationMap(simulationId)),
  latestChronicle: define('posljednja-hronika', async (simulationId) => ({ edition: (await fetchLatestChronicle(simulationId)) ?? null })),
  chronicleArchive: define('hronika', (simulationId, q, category, stateId, year) => fetchChronicleArchive(simulationId, { q, category, stateId, year })),
  chronicleEdition: define('izdanje', fetchChronicleEdition),
  stateEconomy: define('drzava', fetchSimulationStateEconomy),
  foreignState: define('tudja-drzava', loadForeignState),
  finances: define('kasa', fetchStateFinances),
  statistics: define('statistika', fetchSimulationStatistics),
  indicators: define('pokazatelji', fetchStateIndicators),
  industryStatistics: define('statistika-kompanija', fetchIndustryStatistics),
  milestones: define('dogadjaji-drzave', fetchStateMilestones),
  relations: define('odnosi', fetchStateRelations),
  threats: define('prijetnje', fetchStateThreats),
  comparison: define('poredjenje', fetchStateComparison),
  diplomacy: define('diplomatija', (simulationId) => fetchDiplomacy(simulationId, { publicOnly: true })),
  government: define('vlada', fetchStateGovernment),
  mandate: define('smjernice', fetchMandate),
  directive: define('resor', fetchMinistryDirective),
  confederationRules: define('pravila-republika', fetchConfederationRules),
  demandRules: define('trajna-pravila', fetchDemandRules),
  budgetRequests: define('preporuke-republikama', fetchConfederationBudgetRequests),
  pendingDecisions: define('odluke-drzave', (simulationId, stateId) => fetchStatePendingDecisions(simulationId, stateId)),
  armyBudgets: define('budzeti-vojski', fetchArmyBudgets),
  armyShortages: define('manjak-vojski', fetchArmyShortages),
  army: define('vojska', fetchSimulationArmyById),
  general: define('general', fetchGeneral),
  armyContracts: define('ugovori-vojske', (simulationId, armyId) => fetchContracts(simulationId, { armyId })),
  stateContracts: define('ugovori-drzave', (simulationId, stateId) => fetchContracts(simulationId, { stateId })),
  market: define('nabavka', loadMarket),
  tenders: define('tenderi', (simulationId, stateId) => fetchTenders(simulationId, stateId ? { stateId } : {})),
  tenderLimits: define('granice-tendera', fetchTenderLimits),
  wars: define('ratovi', fetchSimulationWars),
  war: define('rat', fetchSimulationWarDetail),
  battle: define('bitka', fetchSimulationBattleDetail),
  cities: define('gradovi', fetchSimulationEconomy),
  city: define('grad', fetchSimulationCity),
  factories: define('fabrike', fetchSimulationFactories),
  engineers: define('inzenjeri', fetchSimulationEngineers),
  universities: define('univerziteti', fetchSimulationUniversities),
  developmentCompanies: define('razvojne-kompanije', fetchDevelopmentCompanies),
  industry: define('industrija', fetchIndustry),
  company: define('kompanija', fetchCompany),
  kinSupport: define('sunarodnici', fetchKinSupport),
  embassy: define('ambasada', fetchEmbassy),
  uprising: define('ustanak', fetchStateUprising),
  guerrilla: define('gerila', fetchStateGuerrilla)
});

export { screenRecords };
