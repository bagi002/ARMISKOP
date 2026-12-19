import { formatContinueSummary } from './continueSimulationUi.js';

// Glavni meni igre na pocetnoj stranici (REQ-SW-569): ekrani, stavke i navigacija tastaturom.
const MENU_SCREENS = Object.freeze({ MAIN: 'main', NEW_GAME: 'new', LOAD: 'load', MAPS: 'maps', SETTINGS: 'settings' });

// Stavka ima ili `to` (ruta), ili `screen` (podmeni); `disabled` stavka se preskace pri kretanju.
// REQ-SW-959: glavne radnje (Nastavi, Nova igra, Učitaj partiju) su gore, a `tier: 'secondary'` stavke
// (Scenariji, Editor mapa, Podešavanja) mirnije pri dnu. Tastatura ide kroz sve stavke istim redom.
function buildMainMenuItems(continueSimulation) {
  const items = [];
  if (continueSimulation) {
    items.push({
      key: 'continue',
      label: 'Nastavi',
      detail: `${continueSimulation.name} · ${formatContinueSummary(continueSimulation)}`,
      to: `/simulations/${continueSimulation.id}`
    });
  }
  items.push(
    { key: 'new', label: 'Nova igra', detail: 'Samostalna ili mrežna partija', screen: MENU_SCREENS.NEW_GAME },
    { key: 'load', label: 'Učitaj partiju', detail: 'Sve sačuvane partije', screen: MENU_SCREENS.LOAD },
    { key: 'maps', label: 'Scenariji', detail: 'Ugrađene i moje mape', screen: MENU_SCREENS.MAPS, tier: 'secondary' },
    { key: 'editor', label: 'Editor mapa', detail: 'Nova mapa: države, raspored, gradovi i dekor', to: '/maps/new', tier: 'secondary' },
    { key: 'settings', label: 'Podešavanja', detail: 'Tema i kretanje', screen: MENU_SCREENS.SETTINGS, tier: 'secondary' }
  );
  return items;
}

function firstEnabledIndex(items) {
  const index = items.findIndex((item) => !item.disabled);
  return index === -1 ? 0 : index;
}

// Izbor poslije promjene stavki: ista pozicija dok je aktivna; kad je spisak postao kraci (obrisana posljednja
// stavka, REQ-SW-1186), prethodna aktivna stavka, inace prva aktivna.
function keepMenuSelection(items, currentIndex) {
  if (items[currentIndex] && !items[currentIndex].disabled) return currentIndex;
  for (let index = items.length - 1; currentIndex >= items.length && index >= 0; index -= 1) {
    if (!items[index].disabled) return index;
  }
  return firstEnabledIndex(items);
}

// Strelice gore/dole kruze kroz stavke i preskacu neaktivne; bez aktivnih stavki izbor ostaje.
function moveMenuSelection(items, currentIndex, delta) {
  const count = items.length;
  if (count === 0) return 0;
  for (let step = 1; step <= count; step += 1) {
    const next = (((currentIndex + delta * step) % count) + count) % count;
    if (!items[next].disabled) return next;
  }
  return currentIndex;
}

export { MENU_SCREENS, buildMainMenuItems, firstEnabledIndex, keepMenuSelection, moveMenuSelection };
