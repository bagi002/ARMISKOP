import { resolveFactoryTone } from './cityEconomyUi.js';

// Kartice stranice grada (REQ-SW-1580). Stare adrese (factories, universities, infrastructure) vode na karticu koja
// je preuzela sadržaj, a izabrana stavka (?factory=, ?university=) ostaje ista.
const CITY_TABS = Object.freeze(['overview', 'economy', 'science', 'population']);
const LEGACY_CITY_TABS = Object.freeze({ factories: 'economy', universities: 'science', infrastructure: 'population' });

function resolveCityTab(requested) {
  const tab = LEGACY_CITY_TABS[requested] ?? requested;
  return CITY_TABS.includes(tab) ? tab : 'overview';
}

// Broj uz Privredu i Nauku broji stavke spiska; razvojne kompanije (#1181) i naučni centri (#1180) ulaze u iste brojeve.
function buildCityTabs(city, universities, centers = []) {
  const factories = city.factories ?? [];
  const atRisk = factories.filter((factory) => resolveFactoryTone(factory) !== 'good').length;
  return [
    { key: 'overview', label: 'Pregled' },
    { key: 'economy', label: 'Privreda', count: factories.length, alert: atRisk > 0 ? `${atRisk} fabrika blizu pada nivoa` : '' },
    { key: 'science', label: 'Nauka', count: universities.length + centers.length },
    { key: 'population', label: 'Stanovništvo' }
  ];
}

export { CITY_TABS, LEGACY_CITY_TABS, buildCityTabs, resolveCityTab };
