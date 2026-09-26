import { MAP_CELL_KM2 } from './constants.js';
import { allocateCellQuotas } from './cellQuotas.js';
import { generateContinent } from './continentGenerator.js';
import { createHexGrid } from './hexGrid.js';
import { createDomainContext } from './domainContext.js';
import { computeStateLayout } from './stateLayout.js';
import { computeAutoAnchors } from './autoAnchors.js';

function toAnchorMap(anchors) {
  if (anchors instanceof Map) return new Map(anchors);
  return new Map(Object.entries(anchors ?? {}).map(([key, point]) => [key, { x: Number(point.x), y: Number(point.y) }]));
}

function createContinentDomain(continent) {
  const grid = createHexGrid(continent.cols, continent.rows);
  return createDomainContext(grid, continent.landCells);
}

// Nedostajuci polozaji se racunaju automatski, a zadati ostaju fiksni.
function completeAnchors({ domain, states, anchors, wishes, seed }) {
  const provided = toAnchorMap(anchors);
  const known = new Map(states.filter((state) => provided.has(state.key)).map((state) => [state.key, provided.get(state.key)]));
  if (known.size === states.length) return known;
  return computeAutoAnchors({ domain, states, wishes, locked: known, seed });
}

function layoutDomain({ domain, states, anchors, wishes = [], seed }) {
  const complete = completeAnchors({ domain, states, anchors, wishes, seed });
  const { owners } = computeStateLayout({ domain, states, anchors: complete, seed });
  const keys = Array.from(owners, (owner) => states[owner].key);
  return { keys, anchors: complete };
}

// Kontinent tacne velicine i raspored drzava; states: [{ key, km2, groupKey }].
// cache (opciono): { key, continent, domain } da se kontinent ne generise pri svakom pomeranju.
function buildMapLayout({ seed, states, anchors, wishes = [], cellKm2 = MAP_CELL_KM2, cache = null }) {
  const quotas = allocateCellQuotas(states.map((state) => ({ key: state.key, km2: state.km2 })), cellKm2);
  const layoutStates = states
    .filter((state) => quotas.has(state.key))
    .map((state) => ({ key: state.key, cellCount: quotas.get(state.key), groupKey: state.groupKey ?? null }));
  const landCellCount = layoutStates.reduce((sum, state) => sum + state.cellCount, 0);
  const cacheKey = `${seed}|${landCellCount}`;
  if (cache && cache.key !== cacheKey) {
    cache.key = cacheKey;
    cache.continent = generateContinent({ seed, landCellCount });
    cache.domain = createContinentDomain(cache.continent);
  }
  const continent = cache ? cache.continent : generateContinent({ seed, landCellCount });
  const domain = cache ? cache.domain : createContinentDomain(continent);
  const { keys, anchors: completeLayoutAnchors } = layoutDomain({ domain, states: layoutStates, anchors, wishes, seed });

  return { continent, domain, keys, quotas, anchors: completeLayoutAnchors };
}

// Podela teritorije jedne drzave (npr. na clanice konfederacije).
function buildSubdivisionLayout({ grid, cells, states, anchors, seed, cellKm2 = MAP_CELL_KM2 }) {
  const domain = createDomainContext(grid, cells);
  const quotas = allocateCellQuotas(states.map((state) => ({ key: state.key, km2: state.km2 })), cellKm2);
  const scale = cells.length / Math.max(1, [...quotas.values()].reduce((sum, value) => sum + value, 0));
  const layoutStates = states.filter((state) => quotas.has(state.key)).map((state) => ({
    key: state.key,
    cellCount: quotas.get(state.key),
    groupKey: null
  }));
  fitQuotasToCells(layoutStates, cells.length, scale);
  const { keys, anchors: completeLayoutAnchors } = layoutDomain({ domain, states: layoutStates, anchors, seed });
  return { domain, keys, anchors: completeLayoutAnchors };
}

function fitQuotasToCells(layoutStates, cellCount, scale) {
  layoutStates.forEach((state) => {
    state.cellCount = Math.max(1, Math.round(state.cellCount * scale));
  });
  let difference = cellCount - layoutStates.reduce((sum, state) => sum + state.cellCount, 0);
  const ordered = [...layoutStates].sort((left, right) => right.cellCount - left.cellCount);
  for (let index = 0; difference !== 0 && ordered.length > 0; index = (index + 1) % ordered.length) {
    const step = difference > 0 ? 1 : -1;
    if (step < 0 && ordered[index].cellCount <= 1) continue;
    ordered[index].cellCount += step;
    difference -= step;
  }
}

export { buildMapLayout, buildSubdivisionLayout, createContinentDomain, toAnchorMap };
