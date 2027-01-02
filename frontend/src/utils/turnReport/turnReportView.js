import { buildRuleReportRows } from '../demandRulesUi.js';
import { resolveCurrentMonthName } from '../simulationDate.js';

// Prikaz izvještaja poteza (REQ-SW-1382, REQ-SW-1383). Sa više država „Sve države“ sabira iste redove.
const ALL_STATES = 'all';
const METRICS = [
  { key: 'territory', label: 'Teritorija', unit: 'km²' },
  { key: 'population', label: 'Stanovništvo', unit: '' },
  { key: 'armyPoints', label: 'Vojna snaga', unit: 'poena' },
  { key: 'soldiers', label: 'Vojnici', unit: '' }
];

const formatAmount = (value) => Math.abs(Math.round(value)).toLocaleString('sr-RS');
const toneOf = (value) => (value > 0 ? 'good' : value < 0 ? 'bad' : 'even');

function formatSignedAmount(value) {
  const rounded = Math.round(value);
  return rounded === 0 ? '0' : `${rounded > 0 ? '+' : '−'}${formatAmount(rounded)}`;
}

function formatChange(value, unit = 'EUR') {
  const rounded = Math.round(value);
  if (rounded === 0) return 'bez promjene';
  return `${rounded > 0 ? '▲' : '▼'} ${formatAmount(rounded)}${unit ? ` ${unit}` : ''}`;
}

function sumRows(rowLists, keyOf, addKeys) {
  const merged = new Map();
  for (const row of rowLists.flat()) {
    const known = merged.get(keyOf(row));
    if (!known) merged.set(keyOf(row), { ...row });
    else for (const key of addKeys) known[key] = known[key] === null && row[key] === null ? null : (known[key] ?? 0) + (row[key] ?? 0);
  }
  return [...merged.values()];
}

function mergeCash(cashes) {
  if (cashes.length <= 1) return cashes[0] ?? null;
  const sum = (key) => cashes.reduce((total, cash) => total + cash[key], 0);
  return {
    before: sum('before'), after: sum('after'), change: sum('change'),
    announcedAfter: cashes.every((cash) => cash.announcedAfter !== null) ? sum('announcedAfter') : null,
    rows: sumRows(cashes.map((cash) => cash.rows), (row) => row.key, ['amount', 'announced'])
      .sort((left, right) => (left.key === 'other') - (right.key === 'other') || right.amount - left.amount)
  };
}

function buildMetricRows(states) {
  const known = states.filter((state) => state.metrics?.before);
  if (!known.length) return [];
  const sum = (moment, key) => known.reduce((total, state) => total + (state.metrics[moment]?.[key] ?? 0), 0);
  return METRICS.map(({ key, label, unit }) => {
    const change = sum('after', key) - sum('before', key);
    return { key, label, unit, value: `${formatAmount(sum('after', key))}${unit ? ` ${unit}` : ''}`, change: formatChange(change, key === 'territory' ? unit : ''), tone: toneOf(change) };
  });
}

// Najava i ishod jedan pored drugog; razliku objašnjavaju redovi čiji se iznos razlikuje.
function describeAnnounced(cash) {
  if (cash.announcedAfter === null) return null;
  const difference = cash.after - cash.announcedAfter;
  if (Math.abs(difference) <= 1) return 'Tačno kako je najavljeno.';
  return `${formatAmount(difference)} EUR ${difference > 0 ? 'više' : 'manje'} od najave.`;
}

function buildCashView(cash) {
  if (!cash) return null;
  return {
    after: `${cash.after < 0 ? '−' : ''}${formatAmount(cash.after)} EUR`,
    announced: cash.announcedAfter === null ? null : `${cash.announcedAfter < 0 ? '−' : ''}${formatAmount(cash.announcedAfter)} EUR`,
    change: formatChange(cash.change), tone: toneOf(cash.change), verdict: describeAnnounced(cash),
    rows: cash.rows.map((row) => ({
      key: row.key, label: row.label, amount: formatSignedAmount(row.amount), tone: toneOf(row.amount),
      announced: row.announced === null ? '—' : formatSignedAmount(row.announced),
      isDifferent: row.announced !== null && Math.abs(row.announced - row.amount) > 1
    })),
    total: formatSignedAmount(cash.change)
  };
}

function listTabs(states) {
  return states.length > 1 ? [{ key: ALL_STATES, label: 'Sve države' }, ...states.map((state) => ({ key: String(state.id), label: state.name }))] : [];
}

function selectHomeStories(chronicle, selected, stateId) {
  if (!chronicle) return null;
  return stateId === null ? chronicle.home : chronicle.home.filter((story) => !story.stateIds.length || story.stateIds.includes(stateId));
}

// `selectedKey`: „all“ ili ID države; nepoznat ključ prikazuje sve.
function buildReportView(report, selectedKey = ALL_STATES) {
  const chosen = report.states.find((state) => String(state.id) === selectedKey) ?? null;
  const states = chosen ? [chosen] : report.states;
  const showState = states.length > 1;
  const [only] = states;
  return {
    tabs: listTabs(report.states), selectedKey: chosen ? selectedKey : ALL_STATES, stateId: chosen?.id ?? null, showState,
    title: showState ? 'Sve države' : only.name,
    date: report.month ? `${resolveCurrentMonthName(report.month)} ${report.year}` : null,
    gone: states.filter((state) => state.isGone).map((state) => state.name),
    cash: buildCashView(mergeCash(states.map((state) => state.cash).filter(Boolean))),
    spent: sumRows(states.map((state) => state.spent), (row) => row.category, ['amount'])
      .sort((left, right) => right.amount - left.amount).map((row) => ({ key: row.category, label: row.label, amount: formatAmount(row.amount) })),
    expired: states.flatMap((state) => state.expired.map((item) => ({ key: `${item.type}-${item.id}`, title: item.title, state: showState ? state.name : null }))),
    rules: buildRuleReportRows(states.flatMap((state) => state.ruleAnswers ?? [])),
    metrics: buildMetricRows(states),
    // Nov ili izgubljen nivo tehnologije (REQ-SW-1626); članice konfederacije dijele isti, pa se ne ponavlja.
    technology: [...new Map(states.flatMap((state) => (state.technology ?? []).map((entry) => ({ ...entry, stateId: state.id })))
      .map((entry) => [`${entry.key}-${entry.before}-${entry.after}`, {
        key: `${entry.key}-${entry.before}-${entry.after}`, tone: entry.after > entry.before ? 'good' : 'bad', stateId: entry.stateId,
        text: `${entry.after > entry.before ? 'Nov nivo' : 'Izgubljen nivo'}: ${entry.label} ${entry.before} → ${entry.after}`
      }])).values()],
    home: selectHomeStories(report.chronicle, states, chosen?.id ?? null),
    near: report.chronicle?.near ?? [],
    world: report.chronicle?.world ?? null
  };
}

// Red odluka izabrane države; predlozi bez države važe za sve.
function selectTasks(rows, stateId) {
  return rows.filter((row) => !row.info && (stateId === null || !row.states.length || row.states.some((state) => Number(state.id) === stateId)));
}

export { ALL_STATES, buildReportView, formatChange, formatSignedAmount, selectTasks };
