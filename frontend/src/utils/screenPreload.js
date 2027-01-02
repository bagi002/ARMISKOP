import { DEFENSE_POST } from './defenseDeskUi.js';
import { hasScreenRecord, loadScreenRecord } from './screenMemory.js';
import { screenPages } from './lazyRoutes.js';
import { readArchiveFilters } from './chronicleArchiveUi.js';
import { screenRecords as records } from './screenRecords.js';

// Kod i podaci ekrana prije otvaranja (REQ-SW-1420, #1007): najava pokazivačem i zadržavanje prethodnog ekrana.
const loadedPages = new Set();
const pagePromises = new Map();

// Podaci koje ekran traži čim se otvori; ostale kartice i ploče učitavaju se same, poslije otvaranja.
const STATE_TABS = Object.freeze({
  government: (id, stateId) => [records.government(id, stateId)],
  defense: (id, stateId) => [records.government(id, stateId), records.mandate(id, stateId, DEFENSE_POST)],
  relations: (id, stateId) => [records.relations(id, stateId)],
  economy: () => []
});
const stateRecords = (id, stateId, params, access) => {
  if (access.usesSeats && !access.ownsState?.(Number(stateId)) && !access.isMemberOfConfederation?.(Number(stateId))) {
    return [records.foreignState(id, stateId)];
  }
  return [records.stateEconomy(id, stateId), records.finances(id, stateId), ...(STATE_TABS[params.get('tab')]?.(id, stateId) ?? [])];
};
const ID = '([1-9]\\d*)';
const SCREENS = [
  ['', 'home', (id) => [records.simulation(id), records.latestChronicle(id)]],
  ['/map', 'map', (id) => [records.map(id)]],
  ['/states', 'states', (id) => [records.simulation(id)]],
  [`/states/${ID}`, 'state', stateRecords],
  ['/armies', 'armies', (id) => [records.simulation(id)]],
  [`/armies/${ID}`, 'army', (id, armyId) => [records.simulation(id), records.army(id, armyId)]],
  ['/market', 'market', (id, params) => [records.simulation(id), records.market(id, /^[1-9]\d*$/.test(params.get('state') ?? '') ? params.get('state') : '')]],
  ['/cities', 'cities', (id) => [records.cities(id)]],
  [`/cities/${ID}`, 'city', (id, cityId) => [records.city(id, cityId)]],
  ['/factories', 'factories', (id) => [records.factories(id)]],
  ['/universities', 'universities', (id) => [records.universities(id)]],
  ['/engineers', 'engineers', (id) => [records.engineers(id)]],
  ['/development-companies', 'development-companies', (id) => [records.developmentCompanies(id)]],
  ['/companies', 'companies', (id) => [records.industry(id)]],
  [`/companies/${ID}(?:/.*)?`, 'companies', (id, companyId) => [records.industry(id), records.company(id, companyId)]],
  ['/statistics', 'statistics', (id) => [records.statistics(id)]],
  ['/chronicle', 'chronicle', (id, params) => [records.chronicleArchive(id, ...Object.values(readArchiveFilters(params)))]],
  ['/diplomacy', 'diplomacy', (id) => [records.diplomacy(id)]],
  ['/un', 'un', (id) => [records.simulation(id)]],
  ['/wars', 'wars', (id) => [records.wars(id)]],
  [`/wars/${ID}`, 'war', (id, warId) => [records.war(id, warId)]],
  [`/wars/${ID}/battles/${ID}`, 'battle', (id, warId, battleId) => [records.battle(id, warId, battleId)]]
].map(([path, page, sources]) => ({ pattern: new RegExp(`^/simulations/${ID}${path}/?$`), page, sources }));

// Ekran na adresi partije: dio koda i podaci. `access` je pristup igrača iz MultiplayerContext-a (tuđa država ima svoj prikaz).
function resolveScreen(pathname, search = '', access = {}) {
  for (const { pattern, page, sources } of SCREENS) {
    const match = pattern.exec(pathname);
    if (match) return { page, sources: sources(...match.slice(1).filter(Boolean), new URLSearchParams(search), access) };
  }
  return null;
}

function loadPage(page) {
  if (!pagePromises.has(page)) {
    pagePromises.set(page, screenPages[page]().then(
      () => { loadedPages.add(page); },
      // Neuspjelo učitavanje koda prijavljuje sam ekran; sljedeći pokušaj kreće iznova.
      () => { pagePromises.delete(page); }
    ));
  }
  return pagePromises.get(page);
}

const isPageReady = (screen) => !screen || loadedPages.has(screen.page);
const isScreenReady = (screen) => !screen || (isPageReady(screen) && screen.sources.every(hasScreenRecord));

// Kod i podaci ekrana unaprijed. Greška se ovdje ne prikazuje: ekran će je pokazati kad ga igrač otvori.
function preloadScreen(screen) {
  if (!screen || isScreenReady(screen)) return Promise.resolve();
  return Promise.all([
    isPageReady(screen) ? null : loadPage(screen.page),
    ...screen.sources.filter((source) => !hasScreenRecord(source)).map((source) => loadScreenRecord(source, { recent: true }).catch(() => {}))
  ]).then(() => {});
}

export { isPageReady, isScreenReady, preloadScreen, resolveScreen };
