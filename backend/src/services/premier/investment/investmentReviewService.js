import { STATE_BUDGET, splitIncomeByShares } from '../../../../../shared/economy/index.js';
import {
  DEFAULT_LABOR_TIGHT_PERCENT, PREMIER_POST, isLaborTight, isNewWarning, resolveWarning, summarizeLaborMarket
} from '../../../../../shared/government/index.js';
import {
  goodAmount, lastEuroValue, planEducationOffer, planIndustryOffer, resolveDiscount
} from '../../../../../shared/government/offers/index.js';
import {
  DEVELOPMENT_COMPANY_TYPES, isDevelopmentCompanyTypeUnlocked, resolveDevelopmentCompanySeats
} from '../../../../../shared/economy/index.js';
import { sharedScience } from '../../../../../shared/government/scienceMinisterPolicy.js';
import { OPEN_TECHNOLOGY_BRANCHES } from '../../../../../shared/science/index.js';
import { all } from '../../../config/database.js';
import { withPhaseCache } from '../../../repositories/cache/phaseCache.js';
import { insertInvestmentReview, listInvestmentReviews, listReviewedStateIds } from '../../../repositories/premier/investmentReviewRepository.js';
import { findSimulationEconomyHeader } from '../../../repositories/simulationEconomyReadRepository.js';
import { loadStateTurnIncomes } from '../../../repositories/simulationStateIncomeRepository.js';
import { loadMinistryContext } from '../../government/ministryPlannerInput.js';
import { loadStateBudgetForecast, resolveStatePlan } from '../../stateFinance/stateBudgetPlanService.js';
import { loadOfferCities } from '../offers/ministerOfferService.js';

// Godišnji pregled ulaganja (REQ-SW-1665..1667): jednom godišnje za svaku državu koja ima premijera, iz istih ponuda
// ministara po kojima premijer dijeli budžet, sa mirnodopskim popustom kao u mjeraču, da ratna opasnost ne mijenja
// vrijednost.
const TURNS_PER_YEAR = 4;
const DEVELOPMENT_POTS = Object.freeze([STATE_BUDGET.INDUSTRY, STATE_BUDGET.EDUCATION, STATE_BUDGET.INFRASTRUCTURE]);

async function listReviewStates(simulationId) {
  const rows = await all(
    `SELECT s.id FROM simulation_states s
      WHERE s.simulation_id = ? AND COALESCE(s.is_un_entity, 0) = 0 AND s.absorbed_into_state_id IS NULL
        AND (EXISTS (SELECT 1 FROM simulation_government_posts g WHERE g.state_id = s.id AND g.post = ?)
          OR EXISTS (SELECT 1 FROM simulation_mandates m WHERE m.state_id = s.id AND m.post = ? AND m.enabled = 1))
      ORDER BY s.id ASC;`,
    [simulationId, PREMIER_POST, PREMIER_POST]
  );
  return rows.map((row) => Number(row.id));
}

// Novac koji u godinu dana ostaje za razvoj: priliv kasa Industrija, Obrazovanje i Infrastruktura iznad obaveza.
async function loadDevelopmentMoney(stateId, forecast) {
  const resolved = await resolveStatePlan(stateId, forecast);
  if (!resolved) return 0;
  const inflow = splitIncomeByShares(forecast.expectedIncome, resolved.plan.shares);
  return DEVELOPMENT_POTS.reduce((sum, key) => sum + Math.max(0, inflow[key] - resolved.plan.mandatory[key]), 0) * TURNS_PER_YEAR;
}

function resolveMissingBranches(centerCount, studied, companyCount) {
  const useful = OPEN_TECHNOLOGY_BRANCHES.filter(({ key }) => key !== 'computing' || companyCount > 0);
  if (!centerCount || centerCount >= useful.length) return [];
  return useful.filter(({ key }) => !studied.has(key)).map(({ label }) => label);
}

// Čega u državi nema: prazna mjesta, grane bez istraživača i vrste kompanija koje država ne koristi.
function resolveGaps(cities) {
  const open = cities.filter((city) => !city.isOccupied);
  const centers = open.flatMap((city) => city.centers ?? []);
  const companies = open.flatMap((city) => city.developmentCompanies ?? []);
  const free = (seats, taken) => Math.max(0, seats - taken);
  const emptyPlaces = centers.reduce((sum, center) => sum + free(center.places, center.researchers), 0)
    + companies.reduce((sum, company) => sum + free(resolveDevelopmentCompanySeats(company.level), company.engineers?.length ?? 0), 0);
  const waiting = sharedScience(open).reduce((sum, science) => sum + (science.waiting ?? 0), 0);
  const hasUniversity = open.some((city) => (city.universities ?? []).length);
  const studied = new Set(centers.map((center) => center.branch));
  const owned = new Set(companies.map((company) => company.typeKey));
  const techLevels = open[0]?.techLevels ?? {};
  return {
    emptyPlaces, waiting,
    // Grana fali samo kad za nju nema centra: uz dovoljno centara izbor grane je odluka, a bez ijednog fali centar,
    // koji nudi ministar. Računarstvo bez razvojnih kompanija nema na šta djelovati.
    missingBranches: resolveMissingBranches(centers.length, studied, companies.length),
    missingCompanyTypes: hasUniversity
      ? DEVELOPMENT_COMPANY_TYPES.filter((type) => !owned.has(type.key) && isDevelopmentCompanyTypeUnlocked(type, techLevels))
        .map(({ label }) => label) : []
  };
}

// Ponude industrije i obrazovanja za godinu dana, uz budžet od cijelog godišnjeg prihoda. null bez slobodnih gradova.
async function loadDevelopmentOffers({ stateId, context, income }) {
  const cities = await loadOfferCities(context, stateId);
  if (!cities.some((city) => !city.isOccupied)) return null;
  const common = {
    cities, cycleTurns: TURNS_PER_YEAR, budget: income, discount: resolveDiscount(0),
    laborTight: isLaborTight(summarizeLaborMarket(cities), DEFAULT_LABOR_TIGHT_PERCENT)
  };
  return { industry: planIndustryOffer(common), education: planEducationOffer(common), gaps: resolveGaps(cities) };
}

async function reviewState({ simulation, stateId, context, turnIncomes }) {
  const forecast = await loadStateBudgetForecast(simulation, stateId, turnIncomes);
  const income = Math.max(0, forecast.expectedIncome) * TURNS_PER_YEAR;
  const offers = await loadDevelopmentOffers({ stateId, context, income });
  if (!offers || !(income > 0)) return;
  const list = [offers.industry, offers.education];
  const value = lastEuroValue(list, income);
  const history = await listInvestmentReviews(stateId);
  const good = goodAmount(list);
  const developmentMoney = await loadDevelopmentMoney(stateId, forecast);
  const warning = resolveWarning({
    values: [...history.map((entry) => entry.value), value], goodAmount: good, developmentMoney,
    ...offers.gaps, schoolingPays: goodAmount([offers.education]) > 0
  });
  await insertInvestmentReview({
    simulationId: simulation.id, stateId, year: simulation.currentYear, turnNumber: simulation.turnNumber,
    value, goodAmount: good, developmentMoney, warning, isNew: isNewWarning(warning, history.at(-1)?.warning)
  });
}

// Greška jedne države ne obara ostale.
async function applyInvestmentReviews(simulationId) {
  const simulation = await findSimulationEconomyHeader(simulationId);
  if (!simulation) return;
  await withPhaseCache(async () => {
    const done = await listReviewedStateIds(simulation.id, simulation.currentYear);
    const states = (await listReviewStates(simulation.id)).filter((stateId) => !done.has(stateId));
    if (!states.length) return;
    const context = await loadMinistryContext(simulation.id, 'education');
    const turnIncomes = await loadStateTurnIncomes(simulation.id);
    for (const stateId of states) {
      try {
        await reviewState({ simulation, stateId, context, turnIncomes });
      } catch (error) {
        console.error(`Godišnji pregled ulaganja države ${stateId} nije urađen:`, error);
      }
    }
  });
}

export { applyInvestmentReviews, listReviewStates, reviewState };
