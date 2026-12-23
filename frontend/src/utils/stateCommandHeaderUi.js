import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Zaglavlje "Moje države" (REQ-SW-621, REQ-SW-956): budžet sa trendom prema prethodnom potezu, budžet poslije
// sljedećeg obračuna, teritorija i gradovi. Trend dolazi iz serije /statistics (po državi i potezu).
// Oznake novca su iste kao u HUD-u ("Budžet") i Središtu ("Budžet poslije obračuna").
const BUDGET_LABEL = 'Budžet';
const SETTLEMENT_LABEL = 'Budžet poslije obračuna';

function findStateSeries(statistics, stateId) {
  const entry = (statistics?.states ?? []).find((item) => Number(item.id) === Number(stateId));
  return [...(entry?.series ?? [])].sort((left, right) => left.turnNumber - right.turnNumber);
}

// Razlika posljednje dvije tacke serije za pokazatelj; null kada nema dvije tacke.
function resolveMetricTrend(series, key) {
  const points = (series ?? []).filter((point) => point[key] !== null && point[key] !== undefined);
  if (points.length < 2) return null;
  const current = Number(points[points.length - 1][key]);
  const previous = Number(points[points.length - 2][key]);
  const delta = current - previous;
  return { current, previous, delta, direction: delta > 0 ? 'up' : delta < 0 ? 'down' : null };
}

function formatSignedCurrency(value) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±';
  return `${sign}${formatRoundedCurrency(Math.abs(value))}`;
}

function describeTrend(trend, format) {
  if (!trend || trend.delta === 0 || format(Math.abs(trend.delta)) === format(0)) {
    return 'bez promjene prema prošlom potezu';
  }
  return `${trend.delta > 0 ? '▲' : '▼'} ${format(Math.abs(trend.delta))} prema prošlom potezu`;
}

// Stalni pokazatelji zaglavlja; settlement = resolveSettlement(finansije) ili null dok se ne učita.
// showBudget=false kada HUD već prikazuje budžet ove države (moja država u SP/MP), pa se ne ponavlja.
function buildCommandTiles({ state, settlement = null, budgetTrend = null, territoryTrend = null, showBudget = true }) {
  const occupied = Number(state?.occupiedCityCount ?? 0);
  const after = settlement ? settlement.after : null;
  const budget = Number(state?.budget ?? 0);
  return [
    showBudget ? {
      key: 'budget',
      label: BUDGET_LABEL,
      value: formatRoundedCurrency(budget),
      hint: budgetTrend ? describeTrend(budgetTrend, formatRoundedCurrency) : 'trend poslije prvog poteza',
      tone: 'gold',
      trend: budgetTrend?.direction ?? null
    } : null,
    {
      key: 'settlement',
      label: SETTLEMENT_LABEL,
      value: after === null ? '…' : formatRoundedCurrency(after),
      hint: settlement ? `${formatSignedCurrency(settlement.inflow)} stiže · ${formatSignedCurrency(-settlement.outflow)} plaća se` : 'računa se',
      tone: after !== null && after < 0 ? 'red' : 'green',
      trend: after === null ? null : after < budget ? 'down' : 'up'
    },
    {
      key: 'territory',
      label: 'Teritorija',
      value: `${formatRoundedNumber(state?.territoryKm2 ?? 0)} km²`,
      hint: territoryTrend?.delta ? describeTrend(territoryTrend, (value) => `${formatRoundedNumber(value)} km²`) : 'bez promjene',
      tone: territoryTrend?.delta < 0 ? 'red' : 'neutral',
      trend: territoryTrend?.direction ?? null
    },
    {
      key: 'cities',
      label: 'Gradovi',
      value: String(state?.cityCount ?? 0),
      hint: occupied > 0 ? `${occupied} okupiranih umanjuje prihod` : 'nijedan okupiran',
      tone: occupied > 0 ? 'red' : 'neutral',
      trend: occupied > 0 ? 'down' : null
    }
  ].filter(Boolean);
}

export { BUDGET_LABEL, SETTLEMENT_LABEL, buildCommandTiles, findStateSeries, formatSignedCurrency, resolveMetricTrend };
