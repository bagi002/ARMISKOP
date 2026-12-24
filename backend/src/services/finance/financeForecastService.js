import { STATE_INCOME_CATEGORIES } from '../../../../shared/economy/stateIncomePolicy.js';
import { forecastByTrend, normalizeMandateParams } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';

// Prognoza priliva po trendu (REQ-SW-425): redovni prihodi iz knjige prihoda zadnjih N poteza + trend.
const REGULAR_KEYS = STATE_INCOME_CATEGORIES.filter((category) => category.group === 'regular').map((category) => category.key);

async function loadRegularIncomeSeries(stateId, beforeTurn, turns) {
  const placeholders = REGULAR_KEYS.map(() => '?').join(', ');
  const rows = await all(
    `SELECT turn_number, SUM(amount) AS amount FROM simulation_state_turn_incomes
     WHERE state_id = ? AND turn_number < ? AND turn_number >= ? AND category IN (${placeholders})
     GROUP BY turn_number ORDER BY turn_number ASC;`,
    [stateId, beforeTurn, beforeTurn - turns, ...REGULAR_KEYS]
  );
  return rows.map((row) => ({ turn: Number(row.turn_number), amount: Number(row.amount) || 0 }));
}

function regularPart(forecast) {
  return (forecast.incomeItems ?? []).filter((item) => REGULAR_KEYS.includes(item.key)).reduce((sum, item) => sum + item.amount, 0);
}

// Vraca { enabled, base, trend, expectedIncome, notes }; forecast iz loadStateBudgetForecast.
async function resolveForecastIncome(simulation, stateId, forecast) {
  const option = await loadMandateOptionState(stateId, 'finance.forecast', 'finance');
  const base = forecast.expectedIncome;
  if (!option.enabled) return { enabled: false, base, expectedIncome: base, notes: [] };
  const params = normalizeMandateParams('finance.forecast', option.params);
  const series = await loadRegularIncomeSeries(stateId, simulation.turnNumber + 1, params.lookbackTurns);
  const trend = forecastByTrend(series, params);
  if (!trend) return { enabled: true, base, expectedIncome: base, notes: ['Knjiga prihoda još nema poteza; važi sadašnja prognoza.'] };
  const expectedIncome = Math.max(0, base - regularPart(forecast) + trend.forecast);
  return {
    enabled: true, base, trend, expectedIncome,
    notes: [`Redovni prihodi: prosjek ${Math.round(trend.average)} EUR za ${trend.turns} poteza, trend ${Math.round(trend.slope)} EUR/potez.`]
  };
}

// Ocekivani priliv za budzet premijera i ministra odbrane: trend kada je finance.forecast ukljucen.
async function loadExpectedIncome(simulation, stateId, forecast) {
  return (await resolveForecastIncome(simulation, stateId, forecast)).expectedIncome;
}

export { loadExpectedIncome, resolveForecastIncome };
