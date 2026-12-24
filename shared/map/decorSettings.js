// Podesavanja i rucne izmjene kozmetickih detalja mape (REQ-SW-343, REQ-SW-344). Isti normalizator
// koristi editor pri kreiranju i server pri upisu; nevazece vrijednosti se odbacuju ili ogranicavaju.
const DECOR_SETTINGS_VERSION = 1;

const DECOR_PARAMS = Object.freeze({
  riverDensity: { min: 0, max: 3, step: 0.1, fallback: 1, label: 'Broj rijeka' },
  riverMinLength: { min: 4, max: 30, step: 1, fallback: 9, label: 'Najkraća rijeka (ćelija)' },
  riverMeander: { min: 0, max: 1, step: 0.05, fallback: 0.55, label: 'Vijugavost rijeka' },
  lakeShare: { min: 0, max: 1, step: 0.05, fallback: 0.2, label: 'Udio rijeka sa jezerom' },
  forestShare: { min: 0, max: 0.6, step: 0.01, fallback: 0.22, label: 'Pokrivenost sumom' },
  forestPatchSize: { min: 0.2, max: 1, step: 0.05, fallback: 0.6, label: 'Veličina šuma' },
  roadExtraLinks: { min: 0, max: 1, step: 1, fallback: 1, label: 'Dodatne veze puteva' },
  railwayPopulation: { min: 20000, max: 1000000, step: 10000, fallback: 100000, label: 'Pruga od stanovnika' }
});

const MAX_MANUAL_RIVERS = 120;
const MAX_RIVER_POINTS = 400;
const MAX_MANUAL_LAKES = 120;
const MAX_LIST_ITEMS = 5000;
const MAX_NAME_LENGTH = 40;

function emptyDecorEdits() {
  return {
    rivers: { removed: [], added: [] },
    lakes: { removed: [], added: [] },
    forests: { added: [], removed: [] },
    roads: { removed: [], added: [] }
  };
}

function createDefaultDecorSettings(seed = null) {
  const params = Object.fromEntries(Object.entries(DECOR_PARAMS).map(([key, spec]) => [key, spec.fallback]));
  return { version: DECOR_SETTINGS_VERSION, seed, params, edits: emptyDecorEdits() };
}

function clampParam(key, value) {
  const spec = DECOR_PARAMS[key];
  const number = Number(value);
  if (!Number.isFinite(number)) return spec.fallback;
  return Math.min(spec.max, Math.max(spec.min, number));
}

function finite(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number * 100) / 100 : null;
}

function normalizePoint(point) {
  if (!Array.isArray(point)) return null;
  const x = finite(point[0]);
  const y = finite(point[1]);
  return x === null || y === null ? null : [x, y];
}

function stringList(value) {
  return Array.isArray(value) ? [...new Set(value.map(String).filter(Boolean))].slice(0, MAX_LIST_ITEMS) : [];
}

function cellList(value) {
  return Array.isArray(value)
    ? [...new Set(value.map(Number).filter((cell) => Number.isInteger(cell) && cell >= 0))].slice(0, MAX_LIST_ITEMS)
    : [];
}

function normalizeManualRiver(river, index) {
  const points = (Array.isArray(river?.points) ? river.points : []).map(normalizePoint).filter(Boolean).slice(0, MAX_RIVER_POINTS);
  if (points.length < 2) return null;
  const name = String(river?.name ?? '').trim().slice(0, MAX_NAME_LENGTH);
  return { id: String(river?.id ?? `m${index + 1}`).slice(0, 24), name, points };
}

function normalizeManualLake(lake, index) {
  const x = finite(lake?.x);
  const y = finite(lake?.y);
  if (x === null || y === null) return null;
  const size = Math.min(3, Math.max(0.4, Number(lake?.size) || 1));
  return { id: String(lake?.id ?? `j${index + 1}`).slice(0, 24), x, y, size };
}

function normalizeRoadPair(pair) {
  if (!Array.isArray(pair) || pair.length !== 2) return null;
  const [left, right] = pair.map(Number);
  if (!Number.isInteger(left) || !Number.isInteger(right) || left === right || left < 0 || right < 0) return null;
  return left < right ? [left, right] : [right, left];
}

function normalizeDecorSettings(raw) {
  const base = createDefaultDecorSettings(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const seed = typeof raw.seed === 'string' && /^[a-z0-9]{1,16}$/i.test(raw.seed) ? raw.seed : null;
  const params = Object.fromEntries(Object.keys(DECOR_PARAMS).map((key) => [key, clampParam(key, raw.params?.[key])]));
  const edits = raw.edits ?? {};
  return {
    version: DECOR_SETTINGS_VERSION,
    seed,
    params,
    edits: {
      rivers: {
        removed: stringList(edits.rivers?.removed),
        added: (Array.isArray(edits.rivers?.added) ? edits.rivers.added : []).map(normalizeManualRiver).filter(Boolean).slice(0, MAX_MANUAL_RIVERS)
      },
      lakes: {
        removed: stringList(edits.lakes?.removed),
        added: (Array.isArray(edits.lakes?.added) ? edits.lakes.added : []).map(normalizeManualLake).filter(Boolean).slice(0, MAX_MANUAL_LAKES)
      },
      forests: { added: cellList(edits.forests?.added), removed: cellList(edits.forests?.removed) },
      roads: {
        removed: stringList(edits.roads?.removed),
        added: (Array.isArray(edits.roads?.added) ? edits.roads.added : []).map(normalizeRoadPair).filter(Boolean).slice(0, MAX_LIST_ITEMS)
      }
    }
  };
}

function roadKey(leftCell, rightCell) {
  return leftCell < rightCell ? `${leftCell}-${rightCell}` : `${rightCell}-${leftCell}`;
}

export { DECOR_PARAMS, createDefaultDecorSettings, emptyDecorEdits, normalizeDecorSettings, roadKey };
