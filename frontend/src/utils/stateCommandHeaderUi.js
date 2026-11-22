import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Zaglavlje "Moje drzave" (REQ-SW-621): riznica sa trendom prema prethodnom potezu, budzet poslije
// sljedeceg obracuna, teritorija i gradovi. Trend dolazi iz serije /statistics (po drzavi i potezu).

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
  if (!trend || trend.delta === 0) return 'bez promjene prema proslom potezu';
  return `${trend.delta > 0 ? '▲' : '▼'} ${format(Math.abs(trend.delta))} prema proslom potezu`;
}

// Cetiri plocice zaglavlja; settlement = resolveSettlement(finansije) ili null dok se ne ucita.
function buildCommandTiles({ state, settlement = null, budgetTrend = null, territoryTrend = null }) {
  const occupied = Number(state?.occupiedCityCount ?? 0);
  const after = settlement ? settlement.after : null;
  return [
    {
      key: 'budget',
      label: 'Riznica',
      value: formatRoundedCurrency(state?.budget ?? 0),
      hint: budgetTrend ? describeTrend(budgetTrend, formatRoundedCurrency) : 'trend posle prvog poteza',
      tone: 'gold',
      trend: budgetTrend?.direction ?? null
    },
    {
      key: 'settlement',
      label: 'Poslije obracuna',
      value: after === null ? '…' : formatRoundedCurrency(after),
      hint: settlement ? `${formatSignedCurrency(settlement.inflow)} stize · ${formatSignedCurrency(-settlement.outflow)} placa se` : 'racuna se',
      tone: after !== null && after < 0 ? 'red' : 'green',
      trend: after === null ? null : after < Number(state?.budget ?? 0) ? 'down' : 'up'
    },
    {
      key: 'territory',
      label: 'Teritorija',
      value: `${formatRoundedNumber(state?.territoryKm2 ?? 0)} km²`,
      hint: territoryTrend?.delta ? describeTrend(territoryTrend, (value) => `${formatRoundedNumber(value)} km²`) : (state?.capital ? `glavni grad ${state.capital.name}` : 'bez glavnog grada'),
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
  ];
}

// Sazetak novca za sticky navigaciju: uvijek vidljiv dok igrac skroluje sekciju.
function buildRailMoney({ state, settlement = null }) {
  const after = settlement ? settlement.after : null;
  return {
    budget: formatRoundedCurrency(state?.budget ?? 0),
    after: after === null ? '…' : formatRoundedCurrency(after),
    isNegative: after !== null && after < 0
  };
}

export { buildCommandTiles, buildRailMoney, findStateSeries, formatSignedCurrency, resolveMetricTrend };
