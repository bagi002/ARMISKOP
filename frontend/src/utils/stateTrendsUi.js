import { formatRoundedNumber } from './displayNumber.js';
import { formatGdpPerCapita } from './stateGdpUi.js';

// Pokazatelji sa trendom na Pregledu "Moje drzave" (REQ-SW-622): trenutna vrijednost iz zapisa drzave, razlika
// prema proslom potezu i linija posljednjih poteza iz /statistics. Konfederacija sabira svoje clanice.
const TREND_POINTS = 12;

// Prosječan nivo se mijenja sporo, pa se cijeli broj ne bi pomjerio godinama.
const formatLevel = (value) => (Math.round(Number(value) * 10) / 10).toLocaleString('sr-RS', { maximumFractionDigits: 1 });

const METRICS = Object.freeze([
  { key: 'population', label: 'Stanovnici', section: 'people', format: (value) => formatRoundedNumber(value), weighted: false },
  { key: 'employment', label: 'Zaposlenost', section: 'people', format: (value) => `${formatRoundedNumber(value)} %`, weighted: true, unit: 'p.p.' },
  { key: 'knowledgeIndex', label: 'Indeks znanja', section: 'people', format: (value) => formatRoundedNumber(value), weighted: true },
  { key: 'armyPoints', label: 'Vojna moć', section: 'armies', format: (value) => `${formatRoundedNumber(value)} BP`, weighted: false },
  { key: 'gdpPerCapita', label: 'BDP po stanovniku', section: 'economy', format: formatGdpPerCapita, weighted: true },
  { key: 'infrastructureAvg', label: 'Infrastruktura', section: 'cities', format: formatLevel, weighted: true }
]);

function pointValue(point, key) {
  if (key === 'employment') return point.unemploymentPercent === null || point.unemploymentPercent === undefined ? null : 100 - Number(point.unemploymentPercent);
  const value = point[key];
  return value === null || value === undefined ? null : Number(value);
}

// Serija po potezu: zbir ili prosjek ponderisan stanovnistvom.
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

// Snimak konfederacije vec sadrzi zbir clanica, pa se clanice sabiraju samo kad ga nema. Indeks znanja
// konfederacije je u zapisu drzave zbir indeksa clanica, pa se tako cita i istorija (REQ-SW-1384).
function metricSeries(statistics, state, metric) {
  const states = statistics?.states ?? [];
  const own = states.filter((entry) => Number(entry.id) === Number(state.id));
  const memberIds = new Set((state.members ?? []).map((member) => Number(member.id)));
  const members = states.filter((entry) => memberIds.has(Number(entry.id)));
  if (!members.length) return combineSeries(own, metric);
  if (metric.key === 'knowledgeIndex') return combineSeries(members, { ...metric, weighted: false });
  const ownPoints = combineSeries(own, metric);
  return ownPoints.length ? ownPoints : combineSeries(members, metric);
}

// Isto kao snimak poteza: nivo gradova ponderisan radnom snagom (zaposleni i nezaposleni).
function averageInfrastructure(cities) {
  const residents = (city) => (Number(city.employed) || 0) + (Number(city.unemployed) || 0);
  const total = (cities ?? []).reduce((sum, city) => sum + residents(city), 0);
  return total > 0 ? cities.reduce((sum, city) => sum + residents(city) * (Number(city.infrastructure) || 0), 0) / total : null;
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
  if (metric.key === 'infrastructureAvg') return averageInfrastructure(record.cities);
  return state.gdpPerCapita ?? null;
}

function formatDeltaAmount(metric, absDelta) {
  return metric.unit ? `${formatRoundedNumber(absDelta)} ${metric.unit}` : metric.format(absDelta);
}

function isRoundedZeroDelta(metric, delta) {
  if (Math.abs(delta) < 1e-9) return true;
  return formatDeltaAmount(metric, Math.abs(delta)) === formatDeltaAmount(metric, 0);
}

function describeDelta(metric, delta) {
  if (delta === null) return 'trend poslije prvog poteza';
  if (isRoundedZeroDelta(metric, delta)) return 'bez promjene';
  return `${delta > 0 ? '▲' : '▼'} ${formatDeltaAmount(metric, Math.abs(delta))} prema prošlom potezu`;
}

// Istorija sadrzi samo zavrsene poteze, pa je sadasnja vrijednost posljednja tacka linije, a razlika se racuna
// prema stanju na kraju proslog poteza (REQ-SW-1384).
function buildStateTrends({ statistics, record }) {
  return METRICS.map((metric) => {
    const history = metricSeries(statistics, record.state, metric).map((point) => point.value);
    const now = currentValue(metric, record);
    const points = (now === null ? history : [...history, Number(now)]).slice(-TREND_POINTS);
    const delta = points.length >= 2 ? points[points.length - 1] - points[points.length - 2] : null;
    const value = points[points.length - 1] ?? null;
    const rank = metric.key === 'knowledgeIndex' && record.education?.knowledge?.rank
      ? `#${record.education.knowledge.rank} od ${record.education.knowledge.rankedCount}` : null;
    return {
      key: metric.key,
      label: metric.label,
      section: metric.section,
      value: value === null ? '—' : metric.format(value),
      delta,
      hint: rank ? `${rank} · ${describeDelta(metric, delta)}` : describeDelta(metric, delta),
      direction: delta === null || isRoundedZeroDelta(metric, delta) ? null : delta > 0 ? 'up' : 'down',
      points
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

export { METRICS, buildSparkline, buildStateTrends, currentValue, formatDeltaAmount, isRoundedZeroDelta, metricSeries };
