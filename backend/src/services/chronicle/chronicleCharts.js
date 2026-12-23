// Grafikoni uz članke i rubrike (REQ-SW-1381): računaju se iz snimaka izdanja, pa pokazuju isto što i vijest.
const LINE_MIN_POINTS = 3;
const BAR_ROWS = 6;

const STATE_METRICS = {
  armyPoints: { title: 'Vojna moć', unit: 'poeni' },
  income: { title: 'Prihod po potezu', unit: 'EUR' },
  budget: { title: 'Budžet', unit: 'EUR' },
  gdpPerCapita: { title: 'BDP po stanovniku', unit: 'EUR' },
  knowledge: { title: 'Indeks znanja', unit: 'indeks' },
  population: { title: 'Stanovništvo', unit: 'stanovnika' },
  unemployment: { title: 'Nezaposlenost', unit: '%' },
  territory: { title: 'Teritorija', unit: 'km²' }
};

const WORLD_CHARTS = {
  war: [['bars', 'armyPoints'], ['world', 'armyPoints', 'Vojna moć svijeta', 'poeni'], ['world', 'activeWars', 'Aktivni ratovi', 'ratova']],
  politics: [['bars', 'territory']],
  economy: [['bars', 'gdpPerCapita'], ['world', 'unemploymentPercent', 'Nezaposlenost svijeta', '%'], ['bars', 'income']],
  industry: [['bars', 'knowledge']],
  record: [['bars', 'population'], ['world', 'population', 'Stanovništvo svijeta', 'stanovnika']]
};

// Vijest -> grafikon: kretanje jedne države kroz izdanja ili poredak država.
const LINE_BY_TYPE = {
  army_growth: 'armyPoints', army_decline: 'armyPoints', arsenal_buildup: 'armyPoints', arsenal_losses: 'armyPoints',
  income_decline: 'income', budget_crisis: 'budget', budget_recovered: 'budget', budget_negative: 'budget',
  unemployment_low: 'unemployment', unemployment_high: 'unemployment', population_milestone: 'population',
  brain_drain: 'knowledge', territory_change: 'territory'
};
const BARS_BY_TYPE = { unemployment_leader: 'unemployment' };
const METRIC_IN_KEY = { turn_top_growth: 'line', leader_change: 'bars', world_record: 'bars' };

const finite = (value) => (value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value));

function linePoints(history, read) {
  return history.map((entry) => ({ turn: entry.turnNumber, value: finite(read(entry)) })).filter((point) => point.value !== null);
}

function stateLineChart(history, metric, stateId) {
  const definition = STATE_METRICS[metric];
  const name = history.at(-1)?.states?.[stateId]?.name;
  if (!definition || !name) return null;
  const points = linePoints(history, (entry) => entry.states?.[stateId]?.[metric]);
  if (points.length < LINE_MIN_POINTS || points.at(-1).turn !== history.at(-1).turnNumber) return null;
  return { kind: 'line', id: `line:${metric}:${stateId}`, title: `${definition.title}: ${name}`, unit: definition.unit, points };
}

function worldLineChart(history, metric, title, unit) {
  const points = linePoints(history, (entry) => entry.world?.[metric]);
  if (points.length < LINE_MIN_POINTS || new Set(points.map((point) => point.value)).size < 2) return null;
  return { kind: 'line', id: `world:${metric}`, title, unit, points };
}

// Poredak bez država bez teritorije (egzil, budući pokreti): one se javno ne objavljuju. Subjekat vijesti je istaknut.
function barsChart(history, metric, subjectId = null, hiddenIds = new Set()) {
  const latest = history.at(-1);
  const definition = STATE_METRICS[metric];
  if (!latest || !definition) return null;
  const rows = Object.entries(latest.states ?? {})
    .filter(([id, state]) => !hiddenIds.has(Number(id)) && (state.isConfederation || Number(state.territory) > 0))
    .map(([id, state]) => ({ id: Number(id), label: state.name, value: finite(state[metric]) }))
    .filter((row) => row.value !== null && row.value > 0)
    .sort((a, b) => b.value - a.value || a.id - b.id)
    .slice(0, BAR_ROWS)
    .map((row) => ({ ...row, isSubject: row.id === subjectId }));
  return rows.length >= 3 ? { kind: 'bars', id: `bars:${metric}`, title: definition.title, unit: definition.unit, rows } : null;
}

function storyChart(story, history, hiddenIds) {
  const stateId = story.links?.find((link) => link.kind === 'state')?.id ?? null;
  const [, keyMetric] = String(story.key).split(':');
  const metric = METRIC_IN_KEY[story.type] ? keyMetric : null;
  if (METRIC_IN_KEY[story.type] === 'bars') return barsChart(history, metric, stateId, hiddenIds);
  if (BARS_BY_TYPE[story.type]) return barsChart(history, BARS_BY_TYPE[story.type], stateId, hiddenIds);
  const lineMetric = metric ?? LINE_BY_TYPE[story.type];
  return lineMetric && stateId && !hiddenIds.has(Number(stateId)) ? stateLineChart(history, lineMetric, stateId) : null;
}

function buildSectionCharts(history, hiddenIds = new Set()) {
  return Object.fromEntries(Object.entries(WORLD_CHARTS).map(([section, charts]) => [section, charts
    .map(([kind, metric, title, unit]) => (kind === 'bars'
      ? barsChart(history, metric, null, hiddenIds)
      : worldLineChart(history, metric, title, unit)))
    .filter(Boolean)]));
}

function buildStoryCharts(stories, history, hiddenIds = new Set()) {
  const entries = stories.map((story) => [story.key, storyChart(story, history, hiddenIds)]).filter(([, chart]) => chart);
  return Object.fromEntries(entries);
}

export { buildSectionCharts, buildStoryCharts };
