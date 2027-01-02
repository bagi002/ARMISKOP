import { ARMY_LIST_PARAM } from './armyRegistryDeskUi.js';
import { resolveWorldDirectoryReturn } from './worldDirectoryUi.js';
import { resolveDirectoryReturnPath, resolveStateReturnPath, RETURN_PARAM } from './cityReturnPath.js';
import { resolveMapReturnPath } from './mapReturnContext.js';
import { defenseDeskHref, defenseOriginHref, resolveDefenseReturn } from './defenseDeskUi.js';
import { resolveStateDeskBackLink } from './stateDeskUi.js';
import { simulationPath } from './simulationNavigation.js';

// Pet stalnih ulaza SP i običnog MP (REQ-SW-1292). Stari ekrani se otvaraju iz odredišta druge trake.
const PLAY_DESK_ENTRIES = Object.freeze([
  { key: 'home', label: 'Središte', tour: 'home' },
  { key: 'map', label: 'Mapa', tour: 'map' },
  { key: 'state', label: 'Država', tour: 'my-state' },
  { key: 'military', label: 'Vojska', tour: 'military' },
  { key: 'world', label: 'Svijet', tour: 'states' }
]);

function ownedId(activeStateId) {
  const id = Number(activeStateId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function stateHref(simulationId, stateId, tab, from) {
  const path = simulationPath(simulationId, `/states/${stateId}`);
  const params = new URLSearchParams();
  if (tab && tab !== 'overview') params.set('tab', tab);
  if (from) params.set(RETURN_PARAM, from);
  return params.size ? `${path}?${params}` : path;
}

function dest(key, label, to, tour = null) {
  return { key, label, to, tour };
}

function buildPlayDestinations(simulationId, activeStateId = null, { pathname, search } = {}) {
  const stateId = ownedId(activeStateId);
  const current = new URLSearchParams(search);
  const from = stateId && pathname?.replace(/\/$/, '') === stateHref(simulationId, stateId)
    ? resolveWorldDirectoryReturn(current, simulationId)?.to ?? resolveMapReturnPath(current, simulationId)
    : null;
  const lastDefenseOrigin = current.get('tab') === 'defense' && resolveDefenseReturn(current, simulationId, stateId)
    ? current.get(RETURN_PARAM) : null;
  const defenseBack = defenseOriginHref(pathname, search, simulationId) ?? lastDefenseOrigin ?? from;
  const cityId = /\/cities\/(\d+)\/?$/.exec(pathname ?? '')?.[1];
  const stateBack = cityId ? resolveStateDeskBackLink(current, simulationId, [stateId], cityId) : null;
  const territoryBack = stateBack?.tab !== 'people' ? stateBack?.to : null;
  const state = stateId ? [
    dest('overview', 'Pregled', stateHref(simulationId, stateId, 'overview', from)),
    dest('people', 'Narod', stateBack?.tab === 'people' ? stateBack.to : stateHref(simulationId, stateId, 'people', from)),
    dest('science', 'Nauka', stateHref(simulationId, stateId, 'science', from)),
    dest('economy', 'Ekonomija', stateHref(simulationId, stateId, 'economy', from)),
    dest('government', 'Vlada', stateHref(simulationId, stateId, 'government', from)),
    dest('relations', 'Odnosi', stateHref(simulationId, stateId, 'relations', from)),
    dest('territory', 'Teritorija', territoryBack ?? stateHref(simulationId, stateId, 'cities', from), 'my-cities')
  ] : [];
  return {
    home: [],
    map: [],
    state,
    military: [
      dest('armies', 'Vojske', armiesHref(simulationId, stateId, { list: true }), 'my-armies'),
      dest('wars', 'Ratovi i bitke', simulationPath(simulationId, '/wars'), 'wars'),
      dest('market', 'Nabavka', simulationPath(simulationId, '/market'), 'market'),
      ...(stateId ? [dest('defense', 'Odbrana', defenseDeskHref(simulationId, stateId, defenseBack))] : [])
    ],
    world: [
      dest('states', 'Države', simulationPath(simulationId, '/states')),
      dest('cities', 'Gradovi', simulationPath(simulationId, '/cities'), 'cities'),
      dest('factories', 'Fabrike', simulationPath(simulationId, '/factories'), 'factories'),
      dest('development-companies', 'Razvojne kompanije', simulationPath(simulationId, '/development-companies'), 'development-companies'),
      dest('companies', 'Kompanije', simulationPath(simulationId, '/companies'), 'companies'),
      dest('universities', 'Univerziteti', simulationPath(simulationId, '/universities'), 'universities'),
      dest('engineers', 'Inženjeri', simulationPath(simulationId, '/engineers'), 'engineers'),
      dest('diplomacy', 'Odnosi i sporazumi', simulationPath(simulationId, '/diplomacy'), 'diplomacy'),
      dest('un', 'UN', simulationPath(simulationId, '/un'), 'un'),
      dest('statistics', 'Statistika', simulationPath(simulationId, '/statistics'), 'statistics'),
      dest('chronicle', 'Hronika', simulationPath(simulationId, '/chronicle'), 'chronicle')
    ]
  };
}

const WORLD_DESTINATIONS = new Set(['states', 'cities', 'factories', 'development-companies', 'companies', 'universities', 'engineers', 'diplomacy', 'un', 'statistics', 'chronicle']);
const STATE_DESTINATIONS = new Map([
  ['people', 'people'], ['education', 'people'], ['science', 'science'], ['economy', 'economy'], ['government', 'government'], ['relations', 'relations'],
  ['cities', 'territory'], ['factories', 'territory'], ['manage', 'territory']
]);

function resolvePlayDeskLocation(pathname, search = '', { ownsState, activeStateId } = {}) {
  const match = /^\/simulations\/(\d+)(?:\/([^/]+))?(?:\/(\d+))?/.exec(pathname ?? '');
  const [, simulationId, segment, id] = match ?? [];
  const params = new URLSearchParams(search);
  const tab = params.get('tab');
  if (!segment) return { entry: 'home' };
  if (segment === 'map') return { entry: 'map' };
  if (segment === 'states' && id && ownsState?.(id)) {
    if (tab === 'armies' || tab === 'defense') return { entry: 'military', destinationKey: 'defense' };
    return { entry: 'state', destinationKey: STATE_DESTINATIONS.get(tab) ?? 'overview' };
  }
  if (segment === 'states' && !id && !ownedId(activeStateId) && params.get('desk') === 'state') return { entry: 'state' };
  if (segment === 'cities' && id) {
    const origin = resolveWorldDirectoryReturn(params, simulationId);
    if (['factories', 'development-companies', 'universities', 'engineers'].includes(origin?.directory)) return { entry: 'world', destinationKey: origin.directory };
  }
  if (segment === 'cities' && ownedId(activeStateId)) {
    const registry = resolveDirectoryReturnPath(params, simulationId, 'cities');
    const originParams = registry ? new URLSearchParams(registry.split('?')[1]) : params;
    const stateBack = id && resolveStateDeskBackLink(params, simulationId, [activeStateId], id);
    if (stateBack?.tab === 'people') return { entry: 'state', destinationKey: 'people' };
    const isStateDirectory = id && resolveStateReturnPath(params, simulationId, activeStateId, id);
    if (isStateDirectory || (originParams.get('mine') === '1' && originParams.get('desk') !== 'world')) {
      return { entry: 'state', destinationKey: 'territory' };
    }
  }
  if (segment === 'armies' || segment === 'wars' || segment === 'market') {
    return { entry: 'military', destinationKey: segment };
  }
  return { entry: 'world', destinationKey: WORLD_DESTINATIONS.has(segment) ? segment : 'states' };
}

function armiesHref(simulationId, stateId, { list = false } = {}) {
  if (!stateId) return simulationPath(simulationId, '/armies');
  return simulationPath(simulationId, list ? `/armies?mine=1&${ARMY_LIST_PARAM}=1` : '/armies?mine=1');
}

function resolvePlayEntryHref(simulationId, entryKey, activeStateId = null, { singleArmyId = null } = {}) {
  const stateId = ownedId(activeStateId);
  if (entryKey === 'map') return simulationPath(simulationId, '/map');
  if (entryKey === 'state') return stateId ? stateHref(simulationId, stateId) : simulationPath(simulationId, '/states?desk=state');
  if (entryKey === 'military') {
    const armyId = ownedId(singleArmyId);
    if (stateId && armyId) return simulationPath(simulationId, `/armies/${armyId}`);
    return armiesHref(simulationId, stateId);
  }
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
  buildPlayDestinations,
  resolvePlayDeskLocation,
  resolvePlayDeskNote,
  resolvePlayEntryHref
};
