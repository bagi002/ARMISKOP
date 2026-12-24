import { normalizeSearch, searchVariants } from '../searchText.js';

// Rangiranje brze pretrage (REQ-SW-1440): početak naziva, početak riječi, pa sadržaj; unutar toga moje, susjedi i ostalo.
const GROUP_LIMIT = 5;
const GROUPS = Object.freeze([
  { key: 'states', label: 'Države' },
  { key: 'cities', label: 'Gradovi' },
  { key: 'armies', label: 'Vojske i jedinice' },
  { key: 'factories', label: 'Fabrike' },
  { key: 'screens', label: 'Ekrani' },
  { key: 'actions', label: 'Radnje' }
]);

// Tekst se normalizuje jednom, pri pravljenju indeksa, pa kucanje samo poredi gotove nizove.
function prepareEntry(entry) {
  return { nearness: 0, ...entry, names: searchVariants(entry.match ?? entry.label), details: searchVariants(entry.detail ?? '') };
}

function matchTier({ names, details }, needle) {
  if (names.some((name) => name.startsWith(needle))) return 0;
  if (names.some((name) => name.includes(` ${needle}`) || name.includes(`-${needle}`) || name.includes(`„${needle}`))) return 1;
  if (names.some((name) => name.includes(needle))) return 2;
  // Fabrika i jedinica se nalaze i po gradu, vojsci ili državi iz opisa.
  return details.some((detail) => detail.startsWith(needle) || detail.includes(` ${needle}`)) ? 3 : null;
}

function searchEntries(entries, query, limit = GROUP_LIMIT) {
  const needle = normalizeSearch(query);
  if (!needle) return [];
  const found = new Map();
  entries.forEach((entry, order) => {
    const tier = matchTier(entry, needle);
    if (tier === null) return;
    if (!found.has(entry.group)) found.set(entry.group, []);
    found.get(entry.group).push({ entry, tier, order });
  });
  return GROUPS.filter(({ key }) => found.has(key)).map((group) => {
    const rows = found.get(group.key).sort((a, b) => a.tier - b.tier || a.entry.nearness - b.entry.nearness
      || a.entry.names[0].localeCompare(b.entry.names[0]) || a.order - b.order);
    return { ...group, total: rows.length, items: rows.slice(0, limit).map((row) => row.entry) };
  });
}

function describeResults(groups, query) {
  if (!normalizeSearch(query)) return groups.length ? 'Posljednja otvorena mjesta i ekrani.' : '';
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const shown = groups.reduce((sum, group) => sum + group.items.length, 0);
  if (!total) return 'Nema rezultata.';
  return shown < total ? `Rezultata: ${total}, prikazano ${shown}.` : `Rezultata: ${total}.`;
}

export { GROUPS, GROUP_LIMIT, describeResults, matchTier, prepareEntry, searchEntries };
