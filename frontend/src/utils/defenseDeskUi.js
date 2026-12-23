import { withReturnPath, RETURN_PARAM } from './cityReturnPath.js';

const DEFENSE_POST = 'defense';
const DEFENSE_TABS = [
  { key: 'overview', label: 'Pregled' },
  { key: 'mandate', label: 'Mandat' },
  // Raspodjela budžeta po vojskama (REQ-SW-1320, REQ-SW-1325); mirovne snage i jedinice kod saveznika su
  // u "Izvan države", koja postoji samo kada država njima upravlja.
  { key: 'budgets', label: 'Budžeti vojski' },
  { key: 'abroad', label: 'Izvan države' }
];
// Nekadašnje kartice su detalji u Pregledu, pa njihove stare adrese otvaraju Pregled sa tim detaljem (REQ-SW-1411).
const DEFENSE_DETAILS = ['spending', 'report', 'history'];

function resolveDefenseView(params, { hasAbroad = false } = {}) {
  const view = params.get('defenseView');
  if (DEFENSE_DETAILS.includes(view)) return { tab: 'overview', detail: view };
  const tab = DEFENSE_TABS.find(({ key }) => key === view && (key !== 'abroad' || hasAbroad));
  return { tab: tab?.key ?? 'overview', detail: null };
}

// Stara kartica Vojska (?tab=armies) svoje države u SP/MP vodi na Odbranu → Budžeti vojski; povratak ostaje (REQ-SW-1320).
function legacyArmiesSearch(current) {
  const next = new URLSearchParams({ tab: DEFENSE_POST, defenseView: 'budgets' });
  if (current.get(RETURN_PARAM)) next.set(RETURN_PARAM, current.get(RETURN_PARAM));
  return next;
}

function defenseDeskHref(simulationId, stateId, returnTo, { pick = false, view } = {}) {
  const params = new URLSearchParams({ tab: DEFENSE_POST });
  if (view) params.set('defenseView', view);
  if (pick) {
    params.set('defenseView', 'mandate');
    params.set('candidate', '1');
  }
  return withReturnPath(`/simulations/${simulationId}/states/${stateId}?${params}`, returnTo);
}

function resolveDefenseReturn(params, simulationId, stateId) {
  const path = params.get(RETURN_PARAM) ?? '';
  const base = `/simulations/${simulationId}`;
  if (!path.startsWith(`${base}/`)) return null;
  const [route, query] = path.slice(base.length).split('?');
  if (route === `/states/${stateId}`) {
    const search = new URLSearchParams(query);
    if (search.get('tab') === 'government') {
      search.set('focusPost', DEFENSE_POST);
      return { to: `${base}${route}?${search}`, label: 'Nazad u Vladu' };
    }
    if (search.get('tab') === 'armies') return { to: path, label: 'Nazad na budžete vojski' };
  }
  if (/^\/(armies|wars|market)(?:\/\d+(?:\/battles\/\d+)?)?\/?$/.test(route)) return { to: path, label: 'Nazad u Vojsku' };
  return null;
}

function defenseOriginHref(pathname, search, simulationId) {
  const parts = pathname?.split('/');
  return parts?.[1] === 'simulations' && parts[2] === String(simulationId) && ['armies', 'wars', 'market'].includes(parts[3])
    ? pathname + (search ?? '') : null;
}

function resolveLatestDefenseReport(options = [], { withActions = false } = {}) {
  return options.reduce((latest, option) => {
    const report = option.lastReport;
    if (!report || (withActions && !report.actions?.length)) return latest;
    return !latest || report.turnNumber > latest.lastReport.turnNumber ? option : latest;
  }, null);
}

function buildDefenseOverview(government, mandate) {
  const post = government?.posts?.find((entry) => entry.post === DEFENSE_POST);
  const decisions = (government?.pendingDecisions ?? []).filter(({ post: key }) => key === DEFENSE_POST)
    .sort((a, b) => a.expiresTurn - b.expiresTurn || a.id - b.id);
  const active = mandate?.options?.filter(({ enabled }) => enabled).length;
  return {
    post,
    decisions,
    holder: post?.holder ?? mandate?.holder ?? null,
    acting: Boolean(mandate?.acting && active),
    active,
    latest: resolveLatestDefenseReport(mandate?.options, { withActions: true })
  };
}

export {
  DEFENSE_POST, DEFENSE_TABS, buildDefenseOverview, defenseDeskHref, defenseOriginHref, legacyArmiesSearch, resolveDefenseReturn, resolveDefenseView,
  resolveLatestDefenseReport
};
