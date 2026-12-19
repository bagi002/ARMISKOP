// Tastaturna lista i pretraga entiteta mape (REQ-SW-586): nudi samo drzave i gradove koje mapa vec prikazuje
// (scene.states i scene.cities, gradovi samo kada je sloj gradova ukljucen), pa magla rata, skriveni slojevi
// i nedostupni entiteti ostaju skriveni. Meta je isti objekat koji vraca izbor misem.
const MAX_VISIBLE_OPTIONS = 50;

function normalizeSearch(value) {
  return String(value ?? '')
    .toLowerCase()
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .trim();
}

function buildMapEntityOptions({ scene, showCities = true, states = [] }) {
  const stateNameById = new Map(states.map((state) => [String(state.id), state.name]));
  const stateOptions = (scene?.states ?? [])
    .filter((entry) => /^\d+$/.test(String(entry.key)) && entry.name)
    .map((entry) => ({ id: `state-${entry.key}`, kind: 'state', label: entry.name, detail: 'Država', target: { kind: 'state', stateKey: entry.key } }));
  const cityOptions = showCities
    ? (scene?.cities ?? []).map((city) => ({
      id: `city-${city.id}`,
      kind: 'city',
      label: city.name,
      detail: `Grad · ${stateNameById.get(String(city.stateId)) ?? 'bez države'}`,
      target: { kind: 'city', city }
    }))
    : [];
  const byLabel = (left, right) => left.label.localeCompare(right.label, 'sr', { sensitivity: 'base' });
  return [...stateOptions.sort(byLabel), ...cityOptions.sort(byLabel)];
}

function filterMapEntities(options, query) {
  const needle = normalizeSearch(query);
  const matches = needle ? options.filter((option) => normalizeSearch(`${option.label} ${option.detail}`).includes(needle)) : options;
  return { items: matches.slice(0, MAX_VISIBLE_OPTIONS), total: matches.length };
}

// Strelice se zadrzavaju u listi: -1 je polje pretrage, 0..count-1 stavke.
function moveFinderIndex(index, key, count) {
  if (key === 'ArrowDown') return Math.min(index + 1, count - 1);
  if (key === 'ArrowUp') return Math.max(index - 1, -1);
  if (key === 'Home') return count ? 0 : -1;
  if (key === 'End') return count - 1;
  return index;
}

function describeFinderResult({ shown, total }) {
  if (total === 0) return 'Nema rezultata za ovu pretragu.';
  if (total > shown) return `Prikazano prvih ${shown} od ${total}; suzi pretragu.`;
  return `${total} rezultata.`;
}

export { MAX_VISIBLE_OPTIONS, buildMapEntityOptions, describeFinderResult, filterMapEntities, moveFinderIndex, normalizeSearch };
