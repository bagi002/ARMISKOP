// Pregled statistike (REQ-SW-500): period, rang lista drzava po svim pokazateljima i lideri.
const PERIODS = [
  { key: '6', label: '6 poteza', count: 6 },
  { key: '12', label: '12 poteza', count: 12 },
  { key: 'all', label: 'Svi potezi', count: null }
];

function hasValue(value) {
  return value !== null && value !== undefined;
}

// Potezi i serije samo iz izabranog perioda; promjene "od pocetka" se onda racunaju od pocetka perioda.
function applyPeriod(record, periodKey) {
  const period = PERIODS.find((item) => item.key === periodKey) ?? PERIODS.at(-1);
  const turns = period.count ? record.turns.slice(-period.count) : record.turns;
  const kept = new Set(turns.map((turn) => turn.turnNumber));
  const trim = (item) => ({ ...item, series: item.series.filter((point) => kept.has(point.turnNumber)) });
  return { turns, states: record.states.map(trim), armies: record.armies.map(trim) };
}

// { current, change, changePct } iz poslednja dva poteza sa vrijednoscu; null kada vrijednosti nema.
function latestChange(series, readValue) {
  const points = series.filter((point) => hasValue(readValue(point)));
  if (points.length === 0) return null;
  const current = Number(readValue(points.at(-1)));
  const previous = points.length > 1 ? Number(readValue(points.at(-2))) : current;
  return { current, change: current - previous, changePct: previous > 0 ? (current - previous) / previous : null };
}

function metricReader(metric) {
  return metric.read ?? ((point) => point[metric.key]);
}

// Bolji prvi: veca vrijednost, osim za pokazatelje gdje je manje bolje (npr. nezaposlenost, REQ-SW-510).
function betterFirst(metric) {
  const sign = metric.lowerIsBetter ? 1 : -1;
  return (left, right) => sign * (left.values[metric.key].current - right.values[metric.key].current);
}

// Redovi tabele: vrijednost, promjena i rang po svakom pokazatelju medju prikazanim drzavama.
function buildOverviewRows(states, metrics, { includeConfederations = false } = {}) {
  const visible = states.filter((state) => includeConfederations || !state.isConfederation);
  const rows = visible.map((state) => ({
    id: state.id, label: state.name, color: state.color, isConfederation: state.isConfederation,
    values: Object.fromEntries(metrics.map((metric) => [metric.key, latestChange(state.series, metricReader(metric))]))
  }));
  metrics.forEach((metric) => {
    const ranked = rows.filter((row) => row.values[metric.key]).sort(betterFirst(metric));
    ranked.forEach((row, index) => { row.values[metric.key].rank = index + 1; });
  });
  return rows;
}

function sortOverviewRows(rows, sortKey, direction = 'desc') {
  const factor = direction === 'asc' ? 1 : -1;
  const valueOf = (row) => row.values[sortKey]?.current ?? -Infinity;
  return [...rows].sort((left, right) => {
    if (sortKey === 'name') return factor * left.label.localeCompare(right.label);
    const difference = valueOf(left) - valueOf(right);
    return (difference === 0 || Number.isNaN(difference)) ? left.label.localeCompare(right.label) : factor * difference;
  });
}

// Po pokazatelju: lider (najbolja vrijednost) i najveci napredak od prethodnog poteza u procentima
// (rast, a za pokazatelje gdje je manje bolje - pad).
function buildLeaders(rows, metrics) {
  return metrics.map((metric) => {
    const withValue = rows.filter((row) => row.values[metric.key]);
    const leader = [...withValue].sort(betterFirst(metric))[0] ?? null;
    const sign = metric.lowerIsBetter ? -1 : 1;
    const gain = (row) => sign * (row.values[metric.key].changePct ?? 0);
    const mover = withValue.filter((row) => gain(row) > 0).sort((left, right) => gain(right) - gain(left))[0] ?? null;
    return { metric, leader, mover };
  });
}

// Najjacih n po trenutnoj vrijednosti; konfederacija ulazi, jer clanice nemaju svoju vojsku.
function topIds(items, readValue, count) {
  return items
    .map((item) => ({ id: item.id, value: latestChange(item.series, readValue)?.current ?? -Infinity }))
    .sort((left, right) => right.value - left.value).slice(0, count).map((item) => item.id);
}

function formatPercent(value) {
  if (!hasValue(value) || !Number.isFinite(value)) return '';
  const rounded = Math.round(value * 1000) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

export { PERIODS, applyPeriod, buildLeaders, buildOverviewRows, formatPercent, latestChange, sortOverviewRows, topIds };
