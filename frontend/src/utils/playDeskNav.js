import { simulationPath } from './simulationNavigation.js';

// Pet stalnih ulaza SP i običnog MP (REQ-SW-1292). Stari ekrani se otvaraju iz odredišta druge trake.
const PLAY_DESK_ENTRIES = Object.freeze([
  { key: 'home', label: 'Središte', tour: 'home' },
  { key: 'map', label: 'Mapa', tour: 'map' },
  { key: 'state', label: 'Država', tour: 'my-state' },
  { key: 'military', label: 'Vojska', tour: 'my-armies' },
  { key: 'world', label: 'Svijet', tour: 'states' }
]);

const PLAY_OLD_ITEM_MAP = Object.freeze({
  home: { entry: 'home', dest: null, href: '' },
  map: { entry: 'map', dest: null, href: '/map' },
  'my-state': { entry: 'state', dest: 'overview', href: 'ownedState' },
  'my-cities': { entry: 'state', dest: 'territory', href: '/cities?mine=1' },
  cities: { entry: 'world', dest: 'cities', href: '/cities' },
  universities: { entry: 'world', dest: 'universities', href: '/universities' },
  engineers: { entry: 'world', dest: 'engineers', href: '/engineers' },
  'my-armies': { entry: 'military', dest: 'armies', href: '/armies?mine=1' },
  armies: { entry: 'military', dest: 'armies', href: '/armies' },
  wars: { entry: 'military', dest: 'wars', href: '/wars' },
  market: { entry: 'military', dest: 'market', href: '/market' },
  states: { entry: 'world', dest: 'states', href: '/states' },
  diplomacy: { entry: 'world', dest: 'diplomacy', href: '/diplomacy' },
  un: { entry: 'world', dest: 'un', href: '/un' },
  statistics: { entry: 'world', dest: 'statistics', href: '/statistics' },
  chronicle: { entry: 'world', dest: 'chronicle', href: '/chronicle' },
  factories: { entry: 'world', dest: 'states', href: '/factories' },
  companies: { entry: 'world', dest: 'states', href: '/companies' }
});

const PLAY_SHORTCUT_MAP = Object.freeze({
  1: '',
  2: '/map',
  3: '/states',
  4: '/armies',
  5: '/wars',
  6: '/diplomacy',
  7: '/un',
  8: '/chronicle',
  9: '/statistics',
  M: '/map'
});

function ownedId(activeStateId) {
  const id = Number(activeStateId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function stateHref(simulationId, stateId, tab) {
  const path = simulationPath(simulationId, `/states/${stateId}`);
  return tab && tab !== 'overview' ? `${path}?tab=${tab}` : path;
}

function dest(key, label, to, tour = null) {
  return { key, label, to, tour };
}

function buildPlayDestinations(simulationId, activeStateId = null) {
  const stateId = ownedId(activeStateId);
  const state = stateId ? [
    dest('overview', 'Pregled', stateHref(simulationId, stateId), 'my-state'),
    dest('economy', 'Ekonomija', stateHref(simulationId, stateId, 'economy')),
    dest('government', 'Vlada', stateHref(simulationId, stateId, 'government')),
    dest('relations', 'Odnosi', stateHref(simulationId, stateId, 'relations')),
    dest('territory', 'Teritorija', stateHref(simulationId, stateId, 'cities'), 'my-cities')
  ] : [];
  return {
    home: [],
    map: [],
    state,
    military: [
      dest('armies', 'Moje vojske', simulationPath(simulationId, '/armies?mine=1'), 'my-armies'),
      dest('wars', 'Ratovi i bitke', simulationPath(simulationId, '/wars'), 'wars'),
      dest('market', 'Nabavka', simulationPath(simulationId, '/market'), 'market'),
      ...(stateId ? [dest('defense', 'Odbrana', stateHref(simulationId, stateId, 'armies'))] : [])
    ],
    world: [
      dest('states', 'Države', simulationPath(simulationId, '/states'), 'states'),
      dest('cities', 'Gradovi', simulationPath(simulationId, '/cities'), 'cities'),
      dest('universities', 'Univerziteti', simulationPath(simulationId, '/universities'), 'universities'),
      dest('engineers', 'Inženjeri', simulationPath(simulationId, '/engineers'), 'engineers'),
      dest('diplomacy', 'Odnosi i sporazumi', simulationPath(simulationId, '/diplomacy'), 'diplomacy'),
      dest('un', 'UN', simulationPath(simulationId, '/un'), 'un'),
      dest('statistics', 'Statistika', simulationPath(simulationId, '/statistics'), 'statistics'),
      dest('chronicle', 'Hronika', simulationPath(simulationId, '/chronicle'), 'chronicle')
    ]
  };
}

function parsePlayPath(pathname) {
  const match = /^\/simulations\/\d+(?:\/([^/?]+))?(?:\/(\d+))?/.exec(pathname ?? '');
  return { segment: match?.[1] ?? '', id: match?.[2] ?? null };
}

function resolvePlayDeskEntry(pathname, search = '', { ownsState } = {}) {
  const { segment, id } = parsePlayPath(pathname);
  const tab = new URLSearchParams(search).get('tab');
  const mine = new URLSearchParams(search).get('mine') === '1';
  if (!segment) return 'home';
  if (segment === 'map') return 'map';
  if (segment === 'states' && id && ownsState?.(id)) return tab === 'armies' ? 'military' : 'state';
  if (segment === 'cities' && mine) return 'state';
  if (segment === 'armies' || segment === 'wars' || segment === 'market') return 'military';
  return 'world';
}

function resolvePlayDestinationKey(pathname, search = '', { ownsState } = {}) {
  const entry = resolvePlayDeskEntry(pathname, search, { ownsState });
  const { segment, id } = parsePlayPath(pathname);
  const tab = new URLSearchParams(search).get('tab') || 'overview';
  if (entry === 'state') {
    if (segment === 'cities') return 'territory';
    if (tab === 'economy' || tab === 'government' || tab === 'relations') return tab;
    if (tab === 'cities' || tab === 'factories' || tab === 'manage') return 'territory';
    return 'overview';
  }
  if (entry === 'military') {
    if (segment === 'states' && id) return 'defense';
    if (segment === 'wars' || segment === 'market') return segment;
    return 'armies';
  }
  if (entry === 'world') {
    if (segment === 'states' || !segment) return 'states';
    if (['cities', 'universities', 'engineers', 'diplomacy', 'un', 'statistics', 'chronicle'].includes(segment)) return segment;
    return 'states';
  }
  return null;
}

function resolvePlayEntryHref(simulationId, entryKey, activeStateId = null) {
  const stateId = ownedId(activeStateId);
  if (entryKey === 'map') return simulationPath(simulationId, '/map');
  if (entryKey === 'state') return stateId ? stateHref(simulationId, stateId) : simulationPath(simulationId, '/states');
  if (entryKey === 'military') return simulationPath(simulationId, '/armies?mine=1');
  if (entryKey === 'world') return simulationPath(simulationId, '/states');
  return simulationPath(simulationId);
}

function resolvePlayDeskNote(entryKey, activeStateId) {
  if (entryKey === 'state' && !ownedId(activeStateId)) {
    return 'Nemaš državu. Pregled svijeta je u Svijetu.';
  }
  return '';
}

export {
  PLAY_DESK_ENTRIES,
  PLAY_OLD_ITEM_MAP,
  PLAY_SHORTCUT_MAP,
  buildPlayDestinations,
  resolvePlayDeskEntry,
  resolvePlayDeskNote,
  resolvePlayDestinationKey,
  resolvePlayEntryHref
};
