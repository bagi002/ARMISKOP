import { STATE_BUDGET, splitIncomeByShares } from '../../../../../shared/economy/index.js';
import {
  DEFAULT_LABOR_TIGHT_PERCENT, PREMIER_POST, isLaborTight, isNewWarning, resolveWarning, summarizeLaborMarket
} from '../../../../../shared/government/index.js';
import {
  assessThreats, goodAmount, lastEuroValue, planEducationOffer, planIndustryOffer, resolveDiscount, skipSpent
} from '../../../../../shared/government/offers/index.js';
import { all } from '../../../config/database.js';
import { withPhaseCache } from '../../../repositories/cache/phaseCache.js';
import { insertInvestmentReview, listInvestmentReviews, listReviewedStateIds } from '../../../repositories/premier/investmentReviewRepository.js';
import { findSimulationEconomyHeader } from '../../../repositories/simulationEconomyReadRepository.js';
import { loadStateTurnIncomes } from '../../../repositories/simulationStateIncomeRepository.js';
import { loadMinistryContext } from '../../government/ministryPlannerInput.js';
import { loadStateBudgetForecast, resolveStatePlan } from '../../stateFinance/stateBudgetPlanService.js';
import { loadMemberSpending, loadOfferCities } from '../offers/ministerOfferService.js';
import { loadNeighborReport } from '../offers/neighborReportService.js';
import { loadPremierWorld } from '../premierWorldService.js';

// Godišnji pregled ulaganja (REQ-SW-1665..1667): jednom godišnje za svaku državu koja ima premijera, iz istih ponuda
// ministara po kojima premijer dijeli budžet.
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

// Ponude industrije i obrazovanja za godinu dana, uz budžet od cijelog godišnjeg prihoda. null bez slobodnih gradova.
async function loadDevelopmentOffers({ simulationId, stateId, turnNumber, context, income }) {
  const cities = await loadOfferCities(context, stateId);
  if (!cities.some((city) => !city.isOccupied)) return null;
  const world = await loadPremierWorld(simulationId, stateId);
  if (!world) return null;
  const env = await loadNeighborReport(world, turnNumber);
  const common = {
    cities, cycleTurns: TURNS_PER_YEAR, budget: income,
    discount: resolveDiscount(assessThreats(env.neighbors, env.own + env.allied).risk),
    laborTight: isLaborTight(summarizeLaborMarket(cities), DEFAULT_LABOR_TIGHT_PERCENT)
  };
  const spent = await loadMemberSpending(context, stateId);
  return {
    industry: skipSpent(planIndustryOffer(common), spent[STATE_BUDGET.INDUSTRY]),
    education: skipSpent(planEducationOffer(common), spent[STATE_BUDGET.EDUCATION])
  };
}

async function reviewState({ simulation, stateId, context, turnIncomes }) {
  const forecast = await loadStateBudgetForecast(simulation, stateId, turnIncomes);
  const income = Math.max(0, forecast.expectedIncome) * TURNS_PER_YEAR;
  const offers = await loadDevelopmentOffers({
    simulationId: simulation.id, stateId, turnNumber: simulation.turnNumber, context, income
  });
  if (!offers || !(income > 0)) return;
  const list = [offers.industry, offers.education];
  const value = lastEuroValue(list, income);
  const history = await listInvestmentReviews(stateId);
  const good = goodAmount(list);
  const developmentMoney = await loadDevelopmentMoney(stateId, forecast);
  const warning = resolveWarning({
    values: [...history.map((entry) => entry.value), value], goodAmount: good, developmentMoney,
    schoolingPays: goodAmount([offers.education]) > 0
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
