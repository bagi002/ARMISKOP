// Posljednja otvorena mjesta za brzu pretragu (REQ-SW-1440), po partiji i mjestu za stolom. Pamti se samo adresa; naziv
// daje indeks, pa se mjesto koje igrač više ne vidi ne prikazuje.
const RECENT_LIMIT = 6;
const STORED_LIMIT = 12;
const PLACE_PARAMS = ['tab', 'factory', 'node'];

const storageKey = (simulationId, seat) => `armiskop.recent-places.${simulationId}.${seat ?? 'gm'}`;

// Adresa bez povratka, filtera i rasporeda, da isto mjesto ne stoji dvaput.
function placeOf(href) {
  const [pathname, search = ''] = String(href).split('?');
  const params = new URLSearchParams(search);
  const kept = PLACE_PARAMS.filter((key) => params.get(key)).map((key) => `${key}=${params.get(key)}`);
  return `${pathname.replace(/\/$/, '')}${kept.length ? `?${kept.join('&')}` : ''}`;
}

function readRecentPlaces(simulationId, seat) {
  try {
    const stored = JSON.parse(globalThis.localStorage?.getItem(storageKey(simulationId, seat)) ?? '[]');
    return Array.isArray(stored) ? stored.filter((place) => typeof place === 'string') : [];
  } catch {
    return [];
  }
}

function rememberPlace(simulationId, seat, href) {
  const place = placeOf(href);
  const next = [place, ...readRecentPlaces(simulationId, seat).filter((entry) => entry !== place)].slice(0, STORED_LIMIT);
  try {
    globalThis.localStorage?.setItem(storageKey(simulationId, seat), JSON.stringify(next));
  } catch {
    // Pretraga radi i bez pamćenja mjesta.
  }
}

function resolveRecentEntries(places, entries, currentHref) {
  const byPlace = new Map();
  entries.forEach((entry) => {
    if (!entry.to || entry.group === 'actions') return;
    const place = placeOf(entry.to);
    if (!byPlace.has(place)) byPlace.set(place, entry);
  });
  const current = placeOf(currentHref);
  return places.filter((place) => place !== current && byPlace.has(place)).slice(0, RECENT_LIMIT).map((place) => byPlace.get(place));
}

export { RECENT_LIMIT, placeOf, readRecentPlaces, rememberPlace, resolveRecentEntries };
