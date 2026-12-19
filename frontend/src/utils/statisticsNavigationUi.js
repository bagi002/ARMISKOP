import { PERIODS } from './statisticsOverviewUi.js';

// Adresa stranice Statistika (REQ-SW-500, REQ-SW-1080): kartica, period, država i pokazatelj otvoreni iz Pregleda.
const STATISTICS_TABS = Object.freeze(['overview', 'states', 'armies']);
const DEFAULT_PERIOD = 'all';

function resolveStatisticsTab(value) {
  return STATISTICS_TABS.includes(value) ? value : 'overview';
}

function resolveStatisticsPeriod(value) {
  return PERIODS.some((period) => period.key === value) ? value : DEFAULT_PERIOD;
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

function statisticsPeriodSearch(current, periodKey) {
  const next = new URLSearchParams(current);
  const period = resolveStatisticsPeriod(periodKey);
  if (period === DEFAULT_PERIOD) next.delete('period');
  else next.set('period', period);
  return next;
}

export {
  STATISTICS_TABS,
  resolveStatisticsPeriod,
  resolveStatisticsTab,
  statisticsPeriodSearch,
  statisticsStateSearch,
  statisticsTabSearch
};
