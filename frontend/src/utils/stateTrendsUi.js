import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Pokazatelji sa trendom na Pregledu "Moje drzave" (REQ-SW-622): trenutna vrijednost iz zapisa drzave, razlika
// prema proslom potezu i linija posljednjih poteza iz /statistics. Konfederacija sabira svoje clanice.
const TREND_POINTS = 12;

const METRICS = Object.freeze([
  { key: 'population', label: 'Stanovnici', section: 'people', format: (value) => formatRoundedNumber(value), weighted: false },
  { key: 'employment', label: 'Zaposlenost', section: 'people', format: (value) => `${formatRoundedNumber(value)} %`, weighted: true, unit: 'p.p.' },
  { key: 'knowledgeIndex', label: 'Indeks znanja', section: 'people', format: (value) => formatRoundedNumber(value), weighted: true },
  { key: 'armyPoints', label: 'Vojna moc', section: 'armies', format: (value) => `${formatRoundedNumber(value)} BP`, weighted: false },
  { key: 'gdpPerCapita', label: 'BDP po stanovniku', section: 'economy', format: (value) => formatRoundedCurrency(value), weighted: true }
]);

function pointValue(point, key) {
  if (key === 'employment') return point.unemploymentPercent === null || point.unemploymentPercent === undefined ? null : 100 - Number(point.unemploymentPercent);
  const value = point[key];
  return value === null || value === undefined ? null : Number(value);
}

// Serija po potezu za drzavu i (za konfederaciju) njene clanice: zbir ili prosjek ponderisan stanovnistvom.
function combineSeries(entries, metric) {
  const byTurn = new Map();
  for (const entry of entries) {
    for (const point of entry.series ?? []) {
      const value = pointValue(point, metric.key);
      if (value === null) continue;
      const slot = byTurn.get(point.turnNumber) ?? { sum: 0, weight: 0 };
      const weight = metric.weighted ? Math.max(1, Number(point.population) || 0) : 1;
      slot.sum += metric.weighted ? value * weight : value;
      slot.weight += weight;
      byTurn.set(point.turnNumber, slot);
    }
  }
  return [...byTurn.entries()].sort((left, right) => left[0] - right[0])
    .map(([turn, slot]) => ({ turn, value: metric.weighted ? slot.sum / slot.weight : slot.sum }));
}

function currentValue(metric, record) {
  const { state, education, armyPoints } = record;
  if (metric.key === 'population') return Number(state.population ?? 0);
  if (metric.key === 'employment') {
    const total = Number(state.employed ?? 0) + Number(state.unemployed ?? 0);
    return total > 0 ? (Number(state.employed ?? 0) / total) * 100 : null;
  }
  if (metric.key === 'knowledgeIndex') return education?.knowledge?.index ?? null;
  if (metric.key === 'armyPoints') return Number(armyPoints ?? 0);
  return state.gdpPerCapita ?? null;
}

function describeDelta(metric, delta) {
  if (delta === null) return 'trend poslije prvog poteza';
  if (Math.abs(delta) < 1e-9) return 'bez promjene';
  const amount = metric.unit ? `${formatRoundedNumber(Math.abs(delta))} ${metric.unit}` : metric.format(Math.abs(delta));
  return `${delta > 0 ? '▲' : '▼'} ${amount} prema proslom potezu`;
}

function buildStateTrends({ statistics, record }) {
  const ids = new Set([Number(record.state.id), ...(record.state.members ?? []).map((member) => Number(member.id))]);
  const entries = (statistics?.states ?? []).filter((entry) => ids.has(Number(entry.id)));
  return METRICS.map((metric) => {
    const points = combineSeries(entries, metric).slice(-TREND_POINTS);
    const delta = points.length >= 2 ? points[points.length - 1].value - points[points.length - 2].value : null;
    const value = currentValue(metric, record) ?? points[points.length - 1]?.value ?? null;
    const rank = metric.key === 'knowledgeIndex' && record.education?.knowledge?.rank
      ? `#${record.education.knowledge.rank} od ${record.education.knowledge.rankedCount}` : null;
    return {
      key: metric.key,
      label: metric.label,
      section: metric.section,
      value: value === null ? '—' : metric.format(value),
      hint: rank ? `${rank} · ${describeDelta(metric, delta)}` : describeDelta(metric, delta),
      direction: delta === null || Math.abs(delta) < 1e-9 ? null : delta > 0 ? 'up' : 'down',
      points: points.map((point) => point.value)
    };
  });
}

// Tacke linije u okviru width x height (SVG polyline); jedna tacka ili ravna serija = vodoravna linija.
function buildSparkline(values, width = 96, height = 28) {
  if (!values?.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const coords = values.map((value, index) => {
    const x = values.length > 1 ? index * step : width / 2;
    const y = max === min ? height / 2 : height - 2 - ((value - min) / span) * (height - 4);
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });
  return { points: coords.map(([x, y]) => `${x},${y}`).join(' '), last: coords[coords.length - 1] };
}

export { buildSparkline, buildStateTrends };
