import { formatRoundedNumber } from './displayNumber.js';
import { createDomainContext, createHexGrid } from './mapEngine.js';
import { resolveCurrentMonthName } from './simulationDate.js';
import { METRICS, currentValue, formatDeltaAmount, isRoundedZeroDelta, metricSeries } from './stateTrendsUi.js';

// „Razvoj države“ na Pregledu (REQ-SW-1424): jedan pokazatelj kroz poteze, sa događajima i mjestom među susjedima.
const MAX_POINTS = 40;
const TICK_COUNT = 4;
const TAG_ROWS = 3;
const EVENT_KINDS = {
  war: { label: 'Rat', order: 0 }, peace: { label: 'Mir', order: 1 }, state: { label: 'Država', order: 2 },
  territory: { label: 'Teritorija', order: 3 }, government: { label: 'Vlada', order: 4 }
};

function niceStep(span) {
  const rough = span / TICK_COUNT;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((step) => step >= rough);
}

const digitsOf = (step) => [0, 1, 2, 3, 4].find((digits) => Math.abs(Number(step.toFixed(digits)) - step) < 1e-9) ?? 4;

// Osa ne počinje uvijek od nule: grafikon prati promjenu, a vrijednosti su ispisane uz osu. Nijedan pokazatelj nije negativan.
function buildScale(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(4, Math.abs(max) * 0.1);
  const step = niceStep(span);
  const low = Math.max(0, Math.floor((max === min ? min - span / 2 : min) / step) * step);
  const high = Math.max(low + step, Math.ceil((max === min ? max + span / 2 : max) / step) * step);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, index) => low + index * step);
  return { ticks, digits: digitsOf(step), toY: (value) => 100 - ((value - low) / (high - low)) * 100 };
}

function turnDates(statistics, simulation) {
  const dates = new Map((statistics?.turns ?? []).map((turn) => [turn.turnNumber, turn]));
  dates.set(Number(simulation?.turnNumber), { year: simulation?.currentYear, month: simulation?.currentMonth });
  return dates;
}

// Godina se piše na prvom potezu u godini; kad ih je mnogo, preskaču se ravnomjerno.
function yearTicks(points) {
  const starts = points.filter((point, index) => point.year && point.year !== points[index - 1]?.year);
  const skip = Math.ceil(starts.length / 9);
  return starts.filter((_, index) => index % skip === 0).map((point) => ({ key: point.turn, x: point.x, text: String(point.year) }));
}

// Širina natpisa u procentima grafikona; mjerena na najužoj ploči (475 px, 15 px slova).
const tagWidth = (text) => text.length * 1.6 + 3;

// Oznake događaja u najviše tri reda iznad linije. Mjesto prvo dobijaju važniji događaji (rat i mir prije vlade, REQ-SW-1480);
// oznaka koja nema mjesta ostaje samo kao tačka i u opisu poteza.
function placeTags(points) {
  const rows = Array.from({ length: TAG_ROWS }, () => []);
  const tags = points.filter((point) => point.events.length).map((point) => {
    const [lead] = point.events;
    const extra = point.events.length - 1;
    const text = `${lead.label ?? EVENT_KINDS[lead.kind].label}${extra > 0 ? ` +${extra}` : ''}`;
    const width = tagWidth(text);
    return { key: point.turn, x: point.x, y: point.y, left: Math.min(Math.max(point.x - width / 2, 0), 100 - width), width, row: -1, kind: lead.kind, text };
  });
  [...tags].sort((left, right) => EVENT_KINDS[left.kind].order - EVENT_KINDS[right.kind].order).forEach((tag) => {
    tag.row = rows.findIndex((row) => row.every((other) => tag.left >= other.left + other.width || other.left >= tag.left + tag.width));
    if (tag.row >= 0) rows[tag.row].push(tag);
  });
  return tags;
}

function buildDevelopmentChart({ statistics, record, metricKey, milestones = [] }) {
  const metric = METRICS.find((entry) => entry.key === metricKey) ?? METRICS[0];
  const dates = turnDates(statistics, record.simulation);
  const history = metricSeries(statistics, record.state, metric);
  const now = currentValue(metric, record);
  const series = (now === null ? history : [...history, { turn: Number(record.simulation?.turnNumber ?? (history.at(-1)?.turn ?? 0) + 1), value: Number(now) }]).slice(-MAX_POINTS);
  const base = { key: metric.key, label: metric.label, section: metric.section };
  if (series.length < 2) return { ...base, points: [], isEmpty: true };
  const scale = buildScale(series.map(({ value }) => value));
  const eventsOf = (turn) => milestones.filter((event) => event.turnNumber === turn && EVENT_KINDS[event.kind])
    .sort((left, right) => EVENT_KINDS[left.kind].order - EVENT_KINDS[right.kind].order);
  const points = series.map(({ turn, value }, index) => {
    const { year, month } = dates.get(turn) ?? {};
    const delta = index ? value - series[index - 1].value : null;
    return {
      turn, value, year, x: (index / (series.length - 1)) * 100, y: scale.toY(value), text: metric.format(value),
      date: year ? `${resolveCurrentMonthName(month)} ${year}` : `Potez ${turn}`,
      change: delta === null ? '' : isRoundedZeroDelta(metric, delta) ? 'bez promjene' : `${delta > 0 ? '▲' : '▼'} ${formatDeltaAmount(metric, Math.abs(delta))}`,
      events: eventsOf(turn)
    };
  });
  const [first] = points;
  const last = points[points.length - 1];
  const total = last.value - first.value;
  const summary = `Za ${points.length - 1} poteza: ${isRoundedZeroDelta(metric, total) ? 'bez promjene' : `${total > 0 ? '▲' : '▼'} ${formatDeltaAmount(metric, Math.abs(total))}`}`;
  // Sitna promjena traži decimale na osi, da se ista cifra ne ponovi na dva mjesta.
  const tickText = (value) => (scale.digits ? metric.format(1).replace(/1(,0+)?/, value.toLocaleString('sr-RS', { maximumFractionDigits: scale.digits })) : metric.format(value));
  return {
    ...base, isEmpty: false, points, summary, yTicks: scale.ticks.map((value) => ({ key: value, y: scale.toY(value), text: tickText(value) })),
    xTicks: yearTicks(points), tags: placeTags(points), line: points.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  };
}

// Države sa zajedničkom granicom; konfederacija se gleda kao jedna teritorija svojih članica.
function listNeighborIds(mapRecord, state) {
  const map = mapRecord?.map;
  if (!map) return [];
  const keys = new Set([Number(state.id), ...(state.members ?? []).map((member) => Number(member.id))]);
  const { neighbors } = createDomainContext(createHexGrid(map.cols, map.rows), map.landCells);
  const owners = (map.officials ?? map.holders).map(Number);
  const found = new Set();
  owners.forEach((owner, local) => {
    if (!keys.has(owner)) return;
    for (let direction = 0; direction < 6; direction += 1) {
      const other = owners[neighbors[local * 6 + direction]];
      if (other > 0 && !keys.has(other)) found.add(other);
    }
  });
  return [...found];
}

// Mjesto među susjedima po izabranom pokazatelju, na kraju posljednjeg završenog poteza kao u Statistici.
function buildNeighborRank({ statistics, state, metricKey, neighborIds }) {
  const metric = METRICS.find((entry) => entry.key === metricKey) ?? METRICS[0];
  const lastOf = (entry) => metricSeries(statistics, entry, metric).at(-1)?.value ?? null;
  const mine = lastOf(state);
  const values = (neighborIds ?? []).map((id) => lastOf({ id })).filter((value) => value !== null);
  if (mine === null || !values.length) return null;
  return { place: values.filter((value) => value > mine).length + 1, total: values.length + 1, label: metric.label };
}

function largestCities(cities, limit = 3) {
  return [...(cities ?? [])].sort((left, right) => (Number(right.population) || 0) - (Number(left.population) || 0)).slice(0, limit)
    .map((city) => ({ id: city.id, name: city.name, population: formatRoundedNumber(Number(city.population) || 0) }));
}

export { EVENT_KINDS, buildDevelopmentChart, buildNeighborRank, largestCities, listNeighborIds };
