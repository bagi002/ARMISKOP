// Poslovanje jedne kompanije kroz poteze: novac, prihod, rashodi i ocena trenda (REQ-SW-184).
const MONEY_LINES = [
  { id: 'cash', label: 'Novac', color: '#6fa8dc' },
  { id: 'revenue', label: 'Prihod', color: '#93c47d' },
  { id: 'expenses', label: 'Rashodi', color: '#e06666' },
  { id: 'netFlow', label: 'Neto tok', color: '#ffd966' },
  { id: 'creditDrawn', label: 'Kredit', color: '#c27ba0' }
];

const EXPENSE_GROUP_LABELS = {
  production: 'Proizvodnja',
  operations: 'Linije, skladiste, podrska',
  interest: 'Kamata',
  development: 'Razvoj i ulaganja',
  penalties: 'Penali',
  other: 'Ostalo'
};

const TREND_TURNS = 4;

function sumRange(series, key, from, to) {
  return series.slice(Math.max(0, from), Math.max(0, to)).reduce((sum, point) => sum + Number(point[key] ?? 0), 0);
}

function resolveTrend(recent, previous) {
  if (previous <= 0) return recent > 0 ? 'up' : 'flat';
  const change = recent / previous - 1;
  if (change > 0.1) return 'up';
  if (change < -0.1) return 'down';
  return 'flat';
}

function summarizeBusiness(series) {
  if (series.length === 0) return null;
  const first = series[0];
  const last = series.at(-1);
  const count = series.length;
  const revenueTotal = sumRange(series, 'revenue', 0, count);
  const expensesTotal = sumRange(series, 'expenses', 0, count);
  const netTotal = sumRange(series, 'netFlow', 0, count);
  const revenueRecent = sumRange(series, 'revenue', count - TREND_TURNS, count);
  const revenuePrevious = sumRange(series, 'revenue', count - TREND_TURNS * 2, count - TREND_TURNS);
  const byNet = [...series].sort((left, right) => right.netFlow - left.netFlow);
  return {
    cashNow: last.cash,
    cashChange: last.cash - first.cash,
    creditNow: last.creditDrawn,
    revenueTotal,
    expensesTotal,
    netTotal,
    margin: revenueTotal > 0 ? netTotal / revenueTotal : null,
    revenueRecent,
    revenueTrend: resolveTrend(revenueRecent, revenuePrevious),
    profitableTurns: series.filter((point) => point.netFlow > 0).length,
    turnsCount: count,
    bestTurn: byNet[0],
    worstTurn: byNet.at(-1)
  };
}

const TREND_LABELS = { up: 'raste', down: 'pada', flat: 'stabilan' };

export { EXPENSE_GROUP_LABELS, MONEY_LINES, TREND_LABELS, TREND_TURNS, summarizeBusiness };
