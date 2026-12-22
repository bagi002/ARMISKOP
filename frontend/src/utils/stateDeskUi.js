const TERRITORY_TABS = ['cities', 'factories', 'manage'];
const STATE_DESK_TABS = ['overview', 'people', 'uprising', ...TERRITORY_TABS];

const SWITCH_TABS = new Set(['economy', 'government', 'relations', 'defense', ...STATE_DESK_TABS]);

// Prelazak na drugu svoju državu ostaje na istom odredištu.
function stateDeskSwitchPath(path, tab) {
  if (tab === 'education') tab = 'people';
  return SWITCH_TABS.has(tab) && tab !== 'overview' ? `${path}?tab=${tab}` : path;
}

function stateTerritoryReturnPath(pathname, searchParams, tab, selection) {
  const params = new URLSearchParams(searchParams);
  params.set('tab', tab);
  Object.entries(selection).forEach(([key, value]) => params.set(key, String(value)));
  return `${pathname}?${params}`;
}

const STATE_BACK_LABELS = {
  cities: 'Nazad na gradove države',
  factories: 'Nazad na fabrike države',
  people: 'Nazad na Narod'
};

function resolveStateDeskBackLink(searchParams, simulationId, allowedStateIds, cityId) {
  const value = searchParams.get('from');
  const match = /^\/simulations\/(\d+)\/states\/(\d+)\?([^#]*)$/.exec(value ?? '');
  if (!match || match[1] !== String(simulationId) || !allowedStateIds?.some((id) => String(id) === match[2])) return null;
  const params = new URLSearchParams(match[3]);
  const tab = params.get('tab');
  const label = STATE_BACK_LABELS[tab];
  if (!Object.hasOwn(STATE_BACK_LABELS, tab)) return null;
  if (tab === 'cities') params.set('city', String(cityId));
  return { to: `/simulations/${simulationId}/states/${match[2]}?${params}`, label, tab };
}

export { TERRITORY_TABS, STATE_DESK_TABS, stateDeskSwitchPath, stateTerritoryReturnPath, resolveStateDeskBackLink };
