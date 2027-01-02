import { buildRailGroups } from './gameShellUi.js';

// Pet ulaza gornje trake Komandnog stola (REQ-SW-1285). Sadrži svako odredište postojećeg menija za dati profil.
const ENTRIES = Object.freeze([
  { key: 'home', label: 'Središte', items: ['home'] },
  { key: 'map', label: 'Mapa', items: ['map'] },
  { key: 'state', label: 'Država' },
  { key: 'military', label: 'Vojska', items: ['my-armies', 'armies', 'market', 'wars'] },
  { key: 'world', label: 'Svijet' }
]);
// Igrač u "Državi" ima svoje, a spiskovi svih država i gradova su "Svijet"; GM vodi sve, pa su mu spiskovi u "Državi".
const PROFILE_ITEMS = Object.freeze({
  play: { state: ['my-state', 'my-cities', 'development-companies', 'universities', 'engineers'], world: ['states', 'cities', 'diplomacy', 'un', 'chronicle', 'statistics'] },
  full: { state: ['states', 'cities', 'factories', 'development-companies', 'universities', 'engineers', 'companies'], world: ['diplomacy', 'un', 'chronicle', 'statistics'] }
});

function buildDeskEntries(profile = 'full') {
  const all = new Map(buildRailGroups(profile).flatMap((group) => group.items).map((item) => [item.key, item]));
  return ENTRIES.map((entry) => {
    const keys = entry.items ?? (PROFILE_ITEMS[profile] ?? PROFILE_ITEMS.full)[entry.key];
    const items = keys.map((key) => all.get(key)).filter(Boolean);
    return { key: entry.key, label: entry.label, items, isMenu: items.length > 1 };
  });
}

export { buildDeskEntries };
