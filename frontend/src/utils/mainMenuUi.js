import { formatContinueSummary } from './continueSimulationUi.js';

// Glavni meni igre na pocetnoj stranici (REQ-SW-569): ekrani, stavke i navigacija tastaturom.
const MENU_SCREENS = Object.freeze({ MAIN: 'main', NEW_GAME: 'new', LOAD: 'load', MAPS: 'maps', SETTINGS: 'settings' });

// Stavka ima ili `to` (ruta), ili `screen` (podmeni); `disabled` stavka se preskace pri kretanju.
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
    { key: 'new', label: 'Nova igra', detail: 'Izaberi mod i zapocni partiju', screen: MENU_SCREENS.NEW_GAME },
    { key: 'load', label: 'Ucitaj partiju', detail: 'Sve sacuvane partije', screen: MENU_SCREENS.LOAD },
    { key: 'maps', label: 'Mape', detail: 'Ugradjene i moje mape', screen: MENU_SCREENS.MAPS },
    { key: 'editor', label: 'Editor mapa', detail: 'Nova mapa: drzave, raspored, gradovi i dekor', to: '/maps/new' },
    { key: 'settings', label: 'Podesavanja', detail: 'Izgled igre', screen: MENU_SCREENS.SETTINGS }
  );
  return items;
}

function firstEnabledIndex(items) {
  const index = items.findIndex((item) => !item.disabled);
  return index === -1 ? 0 : index;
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

export { MENU_SCREENS, buildMainMenuItems, firstEnabledIndex, moveMenuSelection };
