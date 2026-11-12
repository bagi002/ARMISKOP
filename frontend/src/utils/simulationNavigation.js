// Meni simulacije po grupama; ista konfiguracija daje i putanju (breadcrumb) na stranicama.
const SIMULATION_NAV_GROUPS = Object.freeze([
  {
    key: 'overview',
    label: 'Pregled',
    items: [
      { key: 'home', label: 'Pocetna simulacije', routeSuffix: '' },
      { key: 'map', label: 'Mapa', routeSuffix: '/map' },
      { key: 'chronicle', label: 'Hronika', routeSuffix: '/chronicle' },
      { key: 'statistics', label: 'Statistika', routeSuffix: '/statistics' }
    ]
  },
  {
    key: 'economy',
    label: 'Drzave i ekonomija',
    items: [
      { key: 'states', label: 'Drzave', routeSuffix: '/states' },
      { key: 'cities', label: 'Gradovi', routeSuffix: '/cities' },
      { key: 'factories', label: 'Fabrike', routeSuffix: '/factories' },
      { key: 'universities', label: 'Univerziteti', routeSuffix: '/universities' },
      { key: 'engineers', label: 'Inzenjeri', routeSuffix: '/engineers' },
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

function simulationPath(simulationId, routeSuffix = '') {
  return `/simulations/${simulationId}${routeSuffix}`;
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

export { SIMULATION_NAV_GROUPS, buildSimulationCrumbs, findNavEntry, simulationPath };
