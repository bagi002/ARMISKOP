import { cityPath, statePath } from '../cityEconomyUi.js';
import { buildPlayDestinations, PLAY_DESK_ENTRIES } from '../playDeskNav.js';
import { SIMULATION_NAV_GROUPS, simulationPath } from '../simulationNavigation.js';
import { prepareEntry } from './quickSearchMatch.js';

// Šta brza pretraga nudi (REQ-SW-1440). Koriste se isti zapisi koje igra već šalje ekranima igrača; ono što igrač ne smije
// da otvori vodi u registar, a tuđe vojske i jedinice se ne navode.
const MINE = 0;
const NEIGHBOR = 1;
const OTHER = 2;
const ACTIONS = Object.freeze([
  { key: 'end-turn', label: 'Završi potez', detail: 'Ide na dugme poteza', action: 'end-turn' },
  { key: 'settings', label: 'Podešavanja', detail: 'Boje, prečice i zvuk', action: 'settings' },
  { key: 'support', label: 'Podrška', detail: 'Prijavi grešku ili prijedlog', action: 'support' }
]);

function buildScreens({ simulationId, isPlay, activeStateId }) {
  if (!isPlay) {
    return SIMULATION_NAV_GROUPS.flatMap((group) => group.items.map((item) => ({
      group: 'screens', key: `screen-${item.key}`, label: item.label, detail: group.label, to: simulationPath(simulationId, item.routeSuffix)
    })));
  }
  const destinations = buildPlayDestinations(simulationId, activeStateId);
  return PLAY_DESK_ENTRIES.flatMap((entry) => (destinations[entry.key].length
    ? destinations[entry.key].map((item) => ({ group: 'screens', key: `screen-${entry.key}-${item.key}`, label: item.label, detail: entry.label, to: item.to }))
    : entry.key === 'home' || entry.key === 'map'
      ? [{ group: 'screens', key: `screen-${entry.key}`, label: entry.label, detail: 'Glavni meni', to: simulationPath(simulationId, entry.key === 'map' ? '/map' : '') }]
      : []));
}

const factoryQuery = (id) => `tab=factories&factory=${id}`;
const withQuery = (href, query) => `${href}${href.includes('?') ? '&' : '?'}${query}`;
const mapSelection = (simulationId, kind, id) => simulationPath(simulationId, `/map?selection=${kind}-${id}`);

function buildSearchIndex({ simulationId, isPlay = false, activeStateId = null, simulation, cities = [], factories = [], units = [], neighborIds = [], access }) {
  const { ownsState, canOpenCity, cityHref } = access;
  const neighbors = new Set(neighborIds.map(Number));
  const states = (simulation?.states ?? []).filter((state) => !state.isUnEntity);
  // Susjed je cijela sila: i članica susjedne konfederacije.
  const powerOf = new Map(states.map((state) => [Number(state.id), Number(state.confederationId ?? state.id)]));
  const nearness = (stateId) => (ownsState(stateId) ? MINE : neighbors.has(powerOf.get(Number(stateId))) ? NEIGHBOR : OTHER);
  const hasMap = Boolean(simulation?.hasMap);
  const entries = [
    ...states.map((state) => ({
      group: 'states', key: `state-${state.id}`, label: state.name, nearness: nearness(state.id), to: statePath(simulationId, state.id),
      detail: isPlay && ownsState(state.id) ? 'Moja država' : state.confederationName ? `Članica: ${state.confederationName}` : state.isConfederation ? 'Konfederacija' : 'Država'
    })),
    ...cities.map((city) => ({
      group: 'cities', key: `city-${city.id}`, label: city.name, detail: city.stateName ?? '', nearness: nearness(city.stateId),
      to: canOpenCity(city.stateId) ? cityHref(simulationId, city.id, city.stateId) : simulationPath(simulationId, `/cities?entry=${city.id}`)
    })),
    ...(simulation?.armies ?? []).filter((army) => ownsState(army.stateId)).map((army) => ({
      group: 'armies', key: `army-${army.id}`, label: army.name, detail: army.stateName ?? '', to: simulationPath(simulationId, `/armies/${army.id}`)
    })),
    ...units.filter((unit) => unit.armyId && ownsState(unit.stateId)).map((unit) => ({
      group: 'armies', key: `unit-${unit.id}`, label: unit.name, detail: unit.armyName ?? '', to: simulationPath(simulationId, `/armies/${unit.armyId}?node=${unit.id}`)
    })),
    ...factories.map((factory) => ({
      group: 'factories', key: `factory-${factory.id}`, label: factory.name, detail: `${factory.cityName}, ${factory.stateName} · nivo ${factory.level}`, nearness: nearness(factory.stateId),
      to: canOpenCity(factory.stateId) ? withQuery(cityHref(simulationId, factory.cityId, factory.stateId), factoryQuery(factory.id))
        : simulationPath(simulationId, `/factories?scope=all&entry=${factory.id}`)
    })),
    ...buildScreens({ simulationId, isPlay, activeStateId }),
    { group: 'actions', key: 'order-weapons', label: 'Naruči naoružanje', detail: 'Otvara Nabavku', to: simulationPath(simulationId, '/market') },
    ...ACTIONS.map((action) => ({ group: 'actions', ...action })),
    ...(hasMap ? [
      ...states.map((state) => ({ kind: 'state', id: state.id, name: state.name, stateId: state.id })),
      ...cities.map((city) => ({ kind: 'city', id: city.id, name: city.name, stateId: city.stateId }))
    ].map(({ kind, id, name, stateId }) => ({
      group: 'actions', key: `map-${kind}-${id}`, label: `Prikaži na mapi: ${name}`, match: name, detail: '', nearness: nearness(stateId) + 1, to: mapSelection(simulationId, kind, id)
    })) : [])
  ];
  return entries.map(prepareEntry);
}

export { buildSearchIndex };
