import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Pokazatelji vođene države na Središtu (REQ-SW-1445): sadašnja vrijednost, razlika prema kraju prošlog poteza i linija
// posljednjih 12 poteza, po istom pravilu kao na Pregledu države (REQ-SW-1384).
const NO_TREND = 'trend poslije prvog poteza';
const NOT_RECORDED = 'promjena poslije ovog poteza';
// Sa više zadataka spisak ima prednost, a pokazatelji su jedan red.
const FULL_TASK_LIMIT = 4;

const withSign = (value, text) => `${value < 0 ? '−' : ''}${text(Math.abs(value))}`;
const formatOneDecimal = (value) => Number(value.toFixed(1)).toLocaleString('sr-RS', { maximumFractionDigits: 1 });

function formatRelation(value) {
  const rounded = Number(value.toFixed(1));
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${formatOneDecimal(Math.abs(rounded))}`;
}

// Kratak zapis za zbijeni red; puna vrijednost ostaje u nazivu veze.
function formatShort(value) {
  const size = Math.abs(value);
  const text = size >= 1e9 ? `${formatOneDecimal(size / 1e9)} mlrd.` : size >= 1e6 ? `${formatOneDecimal(size / 1e6)} mil.`
    : size >= 1e4 ? `${formatRoundedNumber(size / 1e3)} hilj.` : formatRoundedNumber(size);
  return `${value < 0 ? '−' : ''}${text}`;
}

const METRICS = Object.freeze([
  { key: 'budget', label: 'Kasa', tab: 'economy', format: (value) => withSign(value, formatRoundedCurrency), amount: formatRoundedCurrency, short: formatShort },
  { key: 'population', label: 'Stanovništvo', tab: 'people', format: formatRoundedNumber, amount: formatRoundedNumber, short: formatShort },
  { key: 'armyPoints', label: 'Vojna snaga', tab: 'armies', format: (value) => `${formatRoundedNumber(value)} BP`, amount: formatRoundedNumber, short: formatShort },
  { key: 'relation', label: 'Odnos sa susjedima', shortLabel: 'Susjedi', tab: 'relations', format: formatRelation, amount: formatOneDecimal, short: formatRelation }
]);

function describeChange(metric, record) {
  const now = record.now[metric.key];
  if (now === null) return { hint: 'nema susjeda', arrow: '', tone: 'even' };
  if (!record.history.length) return { hint: NO_TREND, arrow: '', tone: 'even' };
  const before = record.history[record.history.length - 1][metric.key];
  if (before === null) return { hint: NOT_RECORDED, arrow: '', tone: 'even' };
  const amount = metric.amount(Math.abs(now - before));
  if (amount === metric.amount(0)) return { hint: 'bez promjene', arrow: '', tone: 'even' };
  const arrow = now > before ? '▲' : '▼';
  return { hint: `${arrow} ${amount}`, arrow, tone: now > before ? 'good' : 'bad' };
}

function buildStateIndicators(record, { simulationId, stateId }) {
  const base = `/simulations/${simulationId}`;
  const tiles = METRICS.map((metric) => {
    const now = record.now[metric.key];
    const points = [...record.history.map((point) => point[metric.key]), now].filter((value) => value !== null);
    return {
      key: metric.key, label: metric.label, shortLabel: metric.shortLabel ?? metric.label, to: `${base}/states/${stateId}?tab=${metric.tab}`,
      value: now === null ? '—' : metric.format(now), short: now === null ? '—' : metric.short(now), points, ...describeChange(metric, record)
    };
  });
  const territory = { key: 'territory', format: formatRoundedNumber, amount: (value) => `${formatRoundedNumber(value)} km²` };
  return { tiles, territory: { value: `${formatRoundedNumber(record.now.territory)} km²`, to: `${base}/map`, ...describeChange(territory, record) } };
}

const isIndicatorsCompact = (taskCount) => taskCount > FULL_TASK_LIMIT;

export { FULL_TASK_LIMIT, buildStateIndicators, formatShort, isIndicatorsCompact };
