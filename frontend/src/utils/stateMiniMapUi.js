import { cellCenterX, cellCenterY, createHexGrid } from './mapEngine.js';
import { buildFogPath, isFogActive } from './mapFogUi.js';
import { buildSimulationMapModel } from './simulationMapViewUi.js';
import { waterPaths } from './headquartersMapUi.js';

// Mini mapa "Moja teritorija" na Pregledu (REQ-SW-622): politicka mapa isjecena oko celija koje drze moje
// drzave (konfederacija = njene clanice), okupirano (srafura glavne mape) i gradovi mojih drzava.
const PADDING_RATIO = 0.18;
const MIN_PADDING = 6;

function stateKeysOf(state) {
  return new Set([String(state.id), ...(state.members ?? []).map((member) => String(member.id))]);
}

function boundsOf(points, focused) {
  let [[minX, minY]] = points;
  let [maxX, maxY] = [minX, minY];
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const padding = focused ? Math.max(2, Math.max(width, height) * 0.07)
    : Math.max(MIN_PADDING, Math.max(width, height) * PADDING_RATIO);
  return { x: minX - padding, y: minY - padding, width: width + padding * 2, height: height + padding * 2 };
}

// mapRecord je odgovor GET /map; null kada partija nema mapu ili drzava nema nijednu celiju.
// `wholeMap` (REQ-SW-954) crta cijelu mapu kada nema drzave ili teritorije (GM, posmatrac): tada su oznaceni
// samo glavni gradovi. `fog` je sjena magle rata iz istog zapisa (REQ-SW-1353: isto za `wholeMap` i `focused`);
// granice drzava su poznate, a gradovi van vidokruga u `focused` prikazu ostaju skriveni.
function buildStateMiniMap(mapRecord, state, { wholeMap = false, focused = false } = {}) {
  const map = mapRecord?.map;
  if (!map || (!state && !wholeMap)) return null;
  const keys = state ? stateKeysOf(state) : new Set();
  const model = buildSimulationMapModel({ map, states: mapRecord.states, battles: mapRecord.battles ?? [], mode: 'states' });
  const grid = createHexGrid(map.cols, map.rows);
  const mine = map.landCells.filter((cell, local) => keys.has(String(model.owners[local])));
  if (!mine.length && (!wholeMap || !map.landCells.length)) return null;
  const framed = mine.length ? mine : map.landCells;
  const visible = focused && isFogActive(mapRecord.fog) ? new Set(mapRecord.fog.visibleCells.map(Number)) : null;
  const showsCity = focused ? (city) => !visible || visible.has(Number(city.cell))
    : (city) => (mine.length ? keys.has(String(city.stateId)) : city.isCapital);
  const colorOf = new Map((mapRecord.states ?? []).map((item) => [String(item.id), item.color ?? null]));
  const hatchById = new Map(model.hatchPaths.map((hatch) => [hatch.id, hatch.d]));
  return {
    viewBox: boundsOf(framed.map((cell) => [cellCenterX(grid, cell), cellCenterY(grid, cell)]), focused),
    silhouette: model.silhouette,
    regions: Object.entries(model.paths).map(([key, d]) => ({ key, d, color: colorOf.get(key) ?? null, isMine: keys.has(key) })),
    // Okupacija koja se tice mene: ja drzim tudje ili drugi drze moje.
    occupied: model.hatchPairs.filter((pair) => keys.has(pair.holder) || keys.has(pair.official))
      .map((pair) => ({ key: pair.key, d: hatchById.get(pair.id), isLoss: keys.has(pair.official) })),
    cities: (mapRecord.cities ?? []).filter(showsCity).map((city) => ({
      id: city.id, name: city.name, isCapital: Boolean(city.isCapital),
      ...(focused ? { isMine: keys.has(String(city.stateId)), population: Number(city.population) || 0 } : {}), x: cellCenterX(grid, city.cell), y: cellCenterY(grid, city.cell)
    })),
    fog: wholeMap || focused ? buildFogPath(map, mapRecord.fog) : null,
    ...(focused ? { water: waterPaths(map) } : {}),
    cellCount: mine.length,
    cellKm2: Number(map.cellKm2) || 0
  };
}

export { buildStateMiniMap };
