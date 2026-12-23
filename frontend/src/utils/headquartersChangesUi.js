import { chronicleLinkTarget } from './chronicleUi.js';
import { buildReportView } from './turnReport/turnReportView.js';

// „Šta se promijenilo kod mene“ na Središtu (REQ-SW-1423): brojevi i domaće vijesti iz istog izvještaja poteza.
const EVENT_LIMIT = 2;
const METRIC_SECTIONS = { population: 'people', armyPoints: 'armies' };
// Veza na mjesto događaja: bitka i rat prije grada, a država samo kad ničeg određenijeg nema.
const LINK_ORDER = ['battle', 'war', 'company', 'city', 'army', 'engineer', 'engineers', 'state'];

function pickTarget(simulationId, story) {
  const [link] = [...(story.links ?? [])].filter((entry) => LINK_ORDER.includes(entry.kind))
    .sort((left, right) => LINK_ORDER.indexOf(left.kind) - LINK_ORDER.indexOf(right.kind));
  return link ? chronicleLinkTarget(simulationId, link) : null;
}

function buildMetricTiles(view, simulationId, stateId) {
  const base = `/simulations/${simulationId}`;
  const section = (tab) => (stateId ? `${base}/states/${stateId}?tab=${tab}` : null);
  const byKey = new Map(view.metrics.map((metric) => [metric.key, metric]));
  const tile = (key, label, to) => {
    const metric = byKey.get(key);
    return metric ? [{ key, label, value: metric.value, change: metric.change, tone: metric.tone, to }] : [];
  };
  return [
    ...(view.cash ? [{ key: 'cash', label: 'Kasa', value: view.cash.after, change: view.cash.change, tone: view.cash.tone, to: section('economy') }] : []),
    ...tile('population', 'Stanovništvo', section(METRIC_SECTIONS.population)),
    ...tile('armyPoints', 'Vojna snaga', section(METRIC_SECTIONS.armyPoints)),
    ...tile('territory', 'Teritorija', `${base}/map`)
  ];
}

// null dok nijedan potez nije obračunat i za državu preuzetu poslije obračuna; bez izabrane države je zbir svih.
function buildHomeChanges(report, stateId, simulationId) {
  if (!report || (stateId && !report.states.some((state) => Number(state.id) === Number(stateId)))) return null;
  const view = buildReportView(report, String(stateId ?? ''));
  const home = view.home ?? [];
  return {
    turnNumber: report.turnNumber, date: view.date,
    metrics: buildMetricTiles(view, simulationId, view.stateId),
    events: home.slice(0, EVENT_LIMIT).map((story) => ({ key: story.key, category: story.category, title: story.title, body: story.body, to: pickTarget(simulationId, story) })),
    moreCount: Math.max(0, home.length - EVENT_LIMIT), hasEdition: view.home !== null,
    isGone: view.gone.length > 0
  };
}

export { EVENT_LIMIT, buildHomeChanges };
