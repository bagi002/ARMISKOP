import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';

// Meni simulacije po grupama; ista konfiguracija daje i putanju (breadcrumb) na stranicama.
const SIMULATION_NAV_GROUPS = Object.freeze([
  {
    key: 'overview',
    label: 'Pregled',
    items: [
      { key: 'home', label: 'Središte', routeSuffix: '' },
      { key: 'map', label: 'Mapa', routeSuffix: '/map' },
      { key: 'chronicle', label: 'Hronika', routeSuffix: '/chronicle' },
      { key: 'statistics', label: 'Statistika', routeSuffix: '/statistics' }
    ]
  },
  {
    key: 'economy',
    label: 'Države i ekonomija',
    items: [
      { key: 'states', label: 'Države', routeSuffix: '/states' },
      { key: 'cities', label: 'Gradovi', routeSuffix: '/cities' },
      { key: 'factories', label: 'Fabrike', routeSuffix: '/factories' },
      { key: 'development-companies', label: 'Razvojne kompanije', routeSuffix: '/development-companies' },
      { key: 'universities', label: 'Univerziteti', routeSuffix: '/universities' },
      { key: 'engineers', label: 'Inženjeri', routeSuffix: '/engineers' },
      { key: 'companies', label: 'Kompanije', routeSuffix: '/companies' }
    ]
  },
  {
    key: 'military',
    label: 'Vojska',
    items: [
      { key: 'armies', label: 'Vojske', routeSuffix: '/armies' },
      { key: 'market', label: 'Vojni market', routeSuffix: '/market' },
      { key: 'wars', label: 'Ratovi i bitke', routeSuffix: '/wars' }
    ]
  },
  {
    key: 'diplomacy',
    label: 'Diplomatija',
    items: [
      { key: 'diplomacy', label: 'Odnosi i sporazumi', routeSuffix: '/diplomacy' },
      { key: 'un', label: 'UN', routeSuffix: '/un' }
    ]
  }
]);

// Meni po modu igre (REQ-SW-598, REQ-SW-632): profil 'full' (GM, GM-MP) ima sve; 'play' (SP, MP)
// skriva samo Fabrike i Kompanije. Gradovi, Univerziteti i Inzenjeri ostaju u traci.
const PLAY_HIDDEN_NAV_KEYS = Object.freeze(['factories', 'companies']);
const PLAY_GROUP_LABELS = Object.freeze({ economy: 'Države' });
// REQ-SW-599 + REQ-SW-615 + REQ-SW-632: Moja drzava / Moji gradovi / Moje vojske uz pune liste.
const PLAY_OWNED_ITEMS = Object.freeze([
  { key: 'my-state', label: 'Moja država', routeKind: 'ownedState', routeSuffix: '/states' },
  { key: 'my-cities', label: 'Moji gradovi', routeSuffix: '/cities?mine=1' },
  { key: 'my-armies', label: 'Moje vojske', routeSuffix: '/armies?mine=1' }
]);
// Prva grupa play menija (REQ-SW-953): ekrani koje igrac otvara svaki potez; ostale stavke ostaju u svojim grupama.
const PLAY_PRIMARY_KEYS = Object.freeze(['home', 'map', 'my-state', 'my-cities', 'my-armies', 'wars']);

function resolveNavProfile(mode) {
  return resolveModeCapabilities(mode).navProfile === 'play' ? 'play' : 'full';
}

function buildNavGroups(profile = 'full') {
  if (profile !== 'play') return SIMULATION_NAV_GROUPS;
  const all = [...SIMULATION_NAV_GROUPS.flatMap((group) => group.items), ...PLAY_OWNED_ITEMS];
  const primary = { key: 'primary', label: 'Moja igra', items: PLAY_PRIMARY_KEYS.map((key) => all.find((item) => item.key === key)) };
  const skipped = new Set([...PLAY_PRIMARY_KEYS, ...PLAY_HIDDEN_NAV_KEYS]);
  const rest = SIMULATION_NAV_GROUPS
    .map((group) => ({
      ...group,
      label: PLAY_GROUP_LABELS[group.key] ?? group.label,
      items: group.items.filter((item) => !skipped.has(item.key))
    }))
    .filter((group) => group.items.length > 0);
  return [primary, ...rest];
}

function simulationPath(simulationId, routeSuffix = '') {
  return `/simulations/${simulationId}${routeSuffix}`;
}

// Href stavke menija: ownedState vodi na stranicu izabrane igraceve drzave, prve u listi (REQ-SW-599, REQ-SW-613);
// ostale stavke na routeSuffix.
function resolveNavHref(simulationId, item, { ownedStates = [] } = {}) {
  if (item?.routeKind === 'ownedState') {
    const firstId = Number(ownedStates[0]?.id);
    return simulationPath(simulationId, Number.isInteger(firstId) && firstId > 0 ? `/states/${firstId}` : '/states');
  }
  return simulationPath(simulationId, item?.routeSuffix ?? '');
}

function findNavEntry(itemKey) {
  for (const group of SIMULATION_NAV_GROUPS) {
    const item = group.items.find((candidate) => candidate.key === itemKey);
    if (item) return { group, item };
  }
  return null;
}

// Putanja: simulacija > grupa > stavka menija > dodatni nivoi ([{ label, to? }]); poslednji nivo je tekuca stranica.
function buildSimulationCrumbs(simulationId, simulationName, itemKey, extra = []) {
  const entry = findNavEntry(itemKey);
  const crumbs = [{ label: simulationName || 'Simulacija', to: simulationPath(simulationId) }];
  if (entry && entry.item.key !== 'home') {
    crumbs.push({ label: entry.group.label });
    crumbs.push({ label: entry.item.label, to: extra.length > 0 ? simulationPath(simulationId, entry.item.routeSuffix) : undefined });
  }
  return [...crumbs, ...extra];
}

export {
  PLAY_HIDDEN_NAV_KEYS,
  PLAY_PRIMARY_KEYS,
  SIMULATION_NAV_GROUPS,
  buildNavGroups,
  buildSimulationCrumbs,
  findNavEntry,
  resolveNavHref,
  resolveNavProfile,
  simulationPath
};
