// Statistika (REQ-SW-500, REQ-SW-1318): period i najjace drzave ili vojske za pocetni izbor na grafikonu.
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

// Najjacih n po trenutnoj vrijednosti; konfederacija ulazi, jer clanice nemaju svoju vojsku.
function topIds(items, readValue, count) {
  return items
    .map((item) => ({ id: item.id, value: latestChange(item.series, readValue)?.current ?? -Infinity }))
    .sort((left, right) => right.value - left.value).slice(0, count).map((item) => item.id);
}

// Početni izbor (REQ-SW-1459): moja država i najjači suparnici po pokazatelju. Države bez vrijednosti ili sa nulom ne ulaze,
// ni moja konfederacija i njene članice, jer su to iste brojke. Bez svoje države (GM) ulaze najjače.
function rivalIds(states, readValue, { ownState = null, ownedIds = [], count = 5 } = {}) {
  const mine = states.find((state) => state.id === Number(ownState?.id)) ?? null;
  const owned = new Set(ownedIds.map(Number));
  const isFamily = (state) => owned.has(state.id) || (mine && (state.id === mine.confederationId || state.confederationId === mine.id));
  const rivals = states.filter((state) => state.id !== mine?.id && !isFamily(state) && latestChange(state.series, readValue)?.current);
  return mine ? [mine.id, ...topIds(rivals, readValue, count)] : topIds(rivals, readValue, count + 1);
}

// Promjena u procentima za tabelu ispod grafikona (StatisticsSummaryTable).
function formatPercent(value) {
  if (!hasValue(value) || !Number.isFinite(value)) return '';
  const rounded = Math.round(value * 1000) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

export { PERIODS, applyPeriod, formatPercent, latestChange, rivalIds, topIds };
