import { isHexColor, normalizeDecorSettings, normalizeFixedGeography, resolveCreationColors } from '../../../shared/map/index.js';
import { findDuplicateName } from '../../../shared/naming/index.js';

const MAX_SEED_LENGTH = 64;
const MAX_CITY_NAME_LENGTH = 60;

function normalizeOptionalColor(value, label = 'Boja drzave') {
  if (value === undefined || value === null || value === '') return null;
  if (!isHexColor(value)) throw new Error(`${label} mora biti u formatu #rrggbb.`);
  return value.toLowerCase();
}

function normalizeSeed(value) {
  const seed = String(value ?? '').trim();
  if (seed === '' || seed.length > MAX_SEED_LENGTH) throw new Error('Oznaka oblika mape je neispravna.');
  return seed;
}

function normalizeAnchors(anchors) {
  if (anchors === undefined || anchors === null) return {};
  if (typeof anchors !== 'object' || Array.isArray(anchors)) throw new Error('Polozaji drzava na mapi su neispravni.');
  const normalized = {};
  Object.entries(anchors).forEach(([key, point]) => {
    const x = Number(point?.x);
    const y = Number(point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Polozaj drzave na mapi je neispravan.');
    normalized[key] = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
  });
  return normalized;
}

function normalizeColorMap(colors) {
  if (!colors || typeof colors !== 'object' || Array.isArray(colors)) return {};
  return Object.fromEntries(Object.entries(colors)
    .map(([key, color]) => [key, normalizeOptionalColor(color)])
    .filter(([, color]) => color !== null));
}

// cityNames: { kljucRasporeda: [ime, ...] }; prazna imena dobijaju podrazumevano ime.
function normalizeCityNames(cityNames) {
  if (cityNames === undefined || cityNames === null) return {};
  if (typeof cityNames !== 'object' || Array.isArray(cityNames)) throw new Error('Imena gradova su neispravna.');
  const normalized = Object.fromEntries(Object.entries(cityNames).map(([key, names]) => {
    if (!Array.isArray(names)) throw new Error('Imena gradova moraju biti lista.');
    return [key, names.map((name) => String(name ?? '').trim().slice(0, MAX_CITY_NAME_LENGTH))];
  }));
  const duplicate = findDuplicateName(Object.values(normalized).flat());
  if (duplicate) throw new Error(`Dva grada ne mogu imati isto ime ("${duplicate}").`);
  return normalized;
}

// cityCells: { kljucRasporeda: [celija | null, ...] }; nevazece celije se ignorisu pri upisu.
function normalizeCityCells(cityCells) {
  if (cityCells === undefined || cityCells === null) return {};
  if (typeof cityCells !== 'object' || Array.isArray(cityCells)) throw new Error('Polozaji gradova su neispravni.');
  return Object.fromEntries(Object.entries(cityCells).map(([key, cells]) => {
    if (!Array.isArray(cells)) throw new Error('Polozaji gradova moraju biti lista.');
    return [key, cells.map((cell) => (Number.isInteger(cell) && cell >= 0 ? cell : null))];
  }));
}

function normalizeMapLayoutPayload(map) {
  if (map === undefined || map === null) return null;
  if (typeof map !== 'object') throw new Error('Podaci mape su neispravni.');
  return {
    seed: normalizeSeed(map.seed),
    anchors: normalizeAnchors(map.anchors),
    cityNames: normalizeCityNames(map.cityNames),
    cityCells: normalizeCityCells(map.cityCells),
    decor: map.decor ? normalizeDecorSettings(map.decor) : null,
    // Gotova geografija predefinisane mape (REQ-SW-594); kljucevi se provjeravaju pri upisu prema drzavama.
    geography: map.geography ? normalizeFixedGeography(map.geography) : null
  };
}

// Boje iz nacrta (ili automatske iz palete) za drzave i clanice konfederacija.
function attachCreationColors(rawStates, normalizedStates) {
  const drafts = normalizedStates.map((state, index) => ({
    color: normalizeOptionalColor(rawStates[index]?.color, `Boja drzave #${index + 1}`),
    memberStates: state.memberStates.map((member, memberIndex) => ({
      color: normalizeOptionalColor(rawStates[index]?.memberStates?.[memberIndex]?.color, 'Boja clanice')
    }))
  }));
  const colors = resolveCreationColors(drafts);
  return normalizedStates.map((state, index) => ({
    ...state,
    color: colors[index].color,
    memberStates: state.memberStates.map((member, memberIndex) => ({ ...member, color: colors[index].memberColors[memberIndex] }))
  }));
}

export {
  MAX_CITY_NAME_LENGTH,
  attachCreationColors,
  normalizeAnchors,
  normalizeColorMap,
  normalizeMapLayoutPayload,
  normalizeOptionalColor,
  normalizeSeed
};
