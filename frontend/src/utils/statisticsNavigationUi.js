import { PERIODS, topIds } from './statisticsOverviewUi.js';
import { STATE_METRICS } from './statisticsUi.js';

// Adresa stranice Statistika (REQ-SW-500, REQ-SW-1080): kartica, period, država i pokazatelj.
const STATISTICS_TABS = Object.freeze(['overview', 'states', 'armies', 'military']);
const DEFAULT_PERIOD = 'all';
const DEFAULT_METRIC = 'armyPoints';

function resolveStatisticsTab(value) {
  return STATISTICS_TABS.includes(value) ? value : 'overview';
}

function resolveStatisticsPeriod(value) {
  return PERIODS.some((period) => period.key === value) ? value : DEFAULT_PERIOD;
}

function resolveStatisticsMetric(value) {
  return STATE_METRICS.some((metric) => metric.key === value) ? value : DEFAULT_METRIC;
}

// Država za prikaz po kategorijama; nepoznat ili izbačen ID daje državu sa najviše poena vojske.
function resolveFocusedStateId(states, value) {
  if (states.some((state) => state.id === Number(value))) return Number(value);
  return topIds(states, (point) => point[DEFAULT_METRIC], 1)[0] ?? states[0]?.id ?? null;
}

function withPeriod(current, next) {
  const period = resolveStatisticsPeriod(current.get('period'));
  if (period !== DEFAULT_PERIOD) next.set('period', period);
  return next;
}

// Promjena kartice zadržava period, a briše državu i pokazatelj otvorene iz Pregleda.
function statisticsTabSearch(current, tab) {
  const next = new URLSearchParams();
  const resolved = resolveStatisticsTab(tab);
  if (resolved !== 'overview') next.set('tab', resolved);
  return withPeriod(current, next);
}

function statisticsStateSearch(current, stateId, metricKey) {
  const next = new URLSearchParams({ tab: 'states', state: String(stateId) });
  if (metricKey) next.set('metric', metricKey);
  return withPeriod(current, next);
}

// Izbor na kartici Države mijenja samo svoj parametar; ostatak adrese ostaje.
function statisticsMetricSearch(current, metricKey) {
  const next = new URLSearchParams(current);
  next.set('metric', resolveStatisticsMetric(metricKey));
  return next;
}

function statisticsFocusSearch(current, stateId) {
  const next = new URLSearchParams(current);
  next.set('state', String(stateId));
  return next;
}

function statisticsPeriodSearch(current, periodKey) {
  const next = new URLSearchParams(current);
  const period = resolveStatisticsPeriod(periodKey);
  if (period === DEFAULT_PERIOD) next.delete('period');
  else next.set('period', period);
  return next;
}

export {
  STATISTICS_TABS,
  resolveFocusedStateId,
  resolveStatisticsMetric,
  resolveStatisticsPeriod,
  resolveStatisticsTab,
  statisticsFocusSearch,
  statisticsMetricSearch,
  statisticsPeriodSearch,
  statisticsStateSearch,
  statisticsTabSearch
};
