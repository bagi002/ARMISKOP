// Stabilni data-tour identifikatori za spotlight (REQ-SW-683).
// Nova stranica u simulationNavigation: dodaj TOUR kljuc + data-tour na UI + korak u tutorialSteps.
const TOUR = Object.freeze({
  shell: 'shell',
  hud: 'hud',
  hudState: 'hud-state',
  rail: 'command-rail',
  railPause: 'rail-pause',
  content: 'content',
  dispatch: 'dispatch',
  endTurn: 'end-turn',
  pause: 'pause',
  hq: 'hq',
  hqHero: 'hq-hero',
  hqTiles: 'hq-tiles',
  hqMyState: 'hq-my-state',
  hqFeed: 'hq-feed',
  hqMap: 'hq-map',
  hqGuide: 'hq-guide',
  pageMap: 'page-map',
  mapTools: 'map-tools',
  mapLegend: 'map-legend',
  pageChronicle: 'page-chronicle',
  pageStatistics: 'page-statistics',
  pageState: 'page-state',
  pageStateRail: 'page-state-rail',
  pageCities: 'page-cities',
  pageUniversities: 'page-universities',
  pageEngineers: 'page-engineers',
  pageFactories: 'page-factories',
  pageCompanies: 'page-companies',
  pageArmies: 'page-armies',
  pageMarket: 'page-market',
  pageWars: 'page-wars',
  pageDiplomacy: 'page-diplomacy',
  pageUn: 'page-un',
  nav: (key) => `nav-${key}`
});

function tourSelector(id) {
  if (!id) return null;
  return `[data-tour="${id}"]`;
}

function queryTourTarget(id) {
  return queryVisibleTourTarget(tourSelector(id));
}

function queryVisibleTourTarget(selector) {
  if (!selector) return null;
  return Array.from(document.querySelectorAll(selector)).find((element) =>
    !element.closest?.('[hidden], [aria-hidden="true"]') &&
    (!element.getClientRects || element.getClientRects().length > 0)
  ) ?? null;
}

export { TOUR, tourSelector, queryTourTarget, queryVisibleTourTarget };
