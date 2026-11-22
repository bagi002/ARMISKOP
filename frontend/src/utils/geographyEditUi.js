import { cellAtPoint, cellCenterX, cellCenterY, createHexGrid, layoutKey, neighborIndex } from './mapEngine.js';

// Rucna geografija u editoru mapa (REQ-SW-594): cetka nad celijama (dodijeli drzavi, dodaj kopno, napravi more),
// zamrzavanje generisanog rasporeda i preslikavanje kljuceva kada se drzave brisu ili mijenjaju.
const GEOGRAPHY_MODES = Object.freeze([
  { key: 'assign', label: 'Dodijeli drzavi', hint: 'Pomjera granicu: kopno ispod cetke prelazi izabranoj drzavi.' },
  { key: 'land', label: 'Dodaj kopno', hint: 'More ispod cetke postaje kopno izabrane drzave.' },
  { key: 'sea', label: 'Napravi more', hint: 'Kopno ispod cetke postaje more (obala, zalivi, jezera).' }
]);
const GEOGRAPHY_BRUSHES = Object.freeze([[0, '1'], [1, '7'], [2, '19'], [3, '37']]);
const GRID_EDGE = 1;

// Generisani raspored -> rucna geografija (iste celije i vlasnici, dalje se mijenja cetkom).
function freezeGeography(result) {
  if (!result?.cells?.length) return null;
  return { cols: result.cols, rows: result.rows, landCells: [...result.cells], holders: [...result.keys] };
}

function isInsideEdge(grid, cell) {
  const col = cell % grid.cols;
  const row = (cell - col) / grid.cols;
  return col >= GRID_EDGE && row >= GRID_EDGE && col < grid.cols - GRID_EDGE && row < grid.rows - GRID_EDGE;
}

// Celije mreze (i kopno i more) u poluprecniku cetke oko tacke; ivica mreze ostaje more.
function brushCellsAt(geography, point, radius) {
  if (!geography || !point) return [];
  const grid = createHexGrid(geography.cols, geography.rows);
  const center = cellAtPoint(grid, point.x, point.y);
  if (center < 0) return [];
  const seen = new Set([center]);
  let frontier = [center];
  for (let step = 0; step < radius; step += 1) {
    const next = [];
    frontier.forEach((cell) => {
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = neighborIndex(grid, cell, direction);
        if (neighbor >= 0 && !seen.has(neighbor)) {
          seen.add(neighbor);
          next.push(neighbor);
        }
      }
    });
    frontier = next;
  }
  return [...seen].filter((cell) => isInsideEdge(grid, cell));
}

// Potez cetke nad geografijom; vraca novu geografiju (original se ne mijenja).
function applyGeographyBrush(geography, cells, mode, key) {
  const owners = new Map(geography.landCells.map((cell, index) => [cell, geography.holders[index]]));
  cells.forEach((cell) => {
    if (mode === 'sea') owners.delete(cell);
    else if (mode === 'land' && key) owners.set(cell, key);
    else if (mode === 'assign' && key && owners.has(cell)) owners.set(cell, key);
  });
  const landCells = [...owners.keys()].sort((left, right) => left - right);
  return { ...geography, landCells, holders: landCells.map((cell) => owners.get(cell)) };
}

// keyMap: stari kljuc -> novi kljuc (ili null); celije bez novog kljuca postaju more.
function remapGeographyKeys(geography, keyMap) {
  if (!geography) return geography;
  const landCells = [];
  const holders = [];
  geography.landCells.forEach((cell, index) => {
    const next = keyMap.has(geography.holders[index]) ? keyMap.get(geography.holders[index]) : geography.holders[index];
    if (next) {
      landCells.push(cell);
      holders.push(next);
    }
  });
  return { ...geography, landCells, holders };
}

function territoryKeys(state, index) {
  const members = state.type === 'confederation' ? state.memberStates ?? [] : [];
  return members.length ? members.map((_, memberIndex) => layoutKey(index, memberIndex)) : [layoutKey(index)];
}

// Kljucevi poslije izmjene liste drzava: brisanje drzave ili clanice pomjera kljuceve iza nje; obicna drzava
// koja postane konfederacija predaje celije prvoj clanici, a konfederacija koja postane obicna spaja clanice.
function buildStateKeyMap(previous, next, removedIndex = null) {
  const keyMap = new Map();
  previous.forEach((state, index) => {
    const oldKeys = territoryKeys(state, index);
    if (index === removedIndex) {
      oldKeys.forEach((key) => keyMap.set(key, null));
      return;
    }
    const nextIndex = removedIndex !== null && index > removedIndex ? index - 1 : index;
    const target = next[nextIndex];
    if (!target) return oldKeys.forEach((key) => keyMap.set(key, null));
    const newKeys = territoryKeys(target, nextIndex);
    const wasGroup = state.type === 'confederation';
    const isGroup = target.type === 'confederation';
    if (!wasGroup || !isGroup) {
      oldKeys.forEach((key) => keyMap.set(key, newKeys[0]));
      return;
    }
    const survivors = (target.memberStates ?? []);
    (state.memberStates ?? []).forEach((member, memberIndex) => {
      const position = survivors.indexOf(member);
      const fallback = survivors.length === (state.memberStates ?? []).length ? memberIndex : -1;
      const resolved = position >= 0 ? position : fallback;
      keyMap.set(oldKeys[memberIndex], resolved >= 0 && resolved < newKeys.length ? newKeys[resolved] : null);
    });
  });
  return keyMap;
}

// Povrsina teritorija iz celija (km²) za nacrt; 1 celija = 100 km².
function geographyTerritoryKm2(geography, cellKm2 = 100) {
  const counts = new Map();
  (geography?.holders ?? []).forEach((key) => counts.set(key, (counts.get(key) ?? 0) + cellKm2));
  return counts;
}

// Nacrt drzava sa povrsinom iz celija (tekst kao u formi); drzava bez celija ima 0 km².
function applyGeographyKm2(states, km2ByKey) {
  return states.map((state, index) => {
    if (state.type !== 'confederation') return { ...state, territoryKm2: String(km2ByKey.get(layoutKey(index)) ?? 0) };
    return {
      ...state,
      memberStates: (state.memberStates ?? []).map((member, memberIndex) => ({
        ...member, territoryKm2: String(km2ByKey.get(layoutKey(index, memberIndex)) ?? 0)
      }))
    };
  });
}

// Obrisi celija poteza za prikaz (SVG points), u istim koordinatama kao mapa.
const HEX_CORNERS = [[0.866, -0.5], [0.866, 0.5], [0, 1], [-0.866, 0.5], [-0.866, -0.5], [0, -1]];
function cellOutlines(geography, cells) {
  if (!geography) return [];
  const grid = createHexGrid(geography.cols, geography.rows);
  return cells.map((cell) => {
    const x = cellCenterX(grid, cell);
    const y = cellCenterY(grid, cell);
    return { cell, points: HEX_CORNERS.map(([dx, dy]) => `${(x + dx).toFixed(3)},${(y + dy).toFixed(3)}`).join(' ') };
  });
}

export {
  GEOGRAPHY_BRUSHES, GEOGRAPHY_MODES, applyGeographyBrush, applyGeographyKm2, brushCellsAt, buildStateKeyMap, cellOutlines,
  freezeGeography, geographyTerritoryKm2, remapGeographyKeys
};
