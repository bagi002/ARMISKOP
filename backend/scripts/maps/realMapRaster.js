import { MAP_KM_PER_UNIT, cellAtPoint, cellCenterX, cellCenterY, createHexGrid, neighborIndex } from '../../../shared/map/index.js';

// Stvarna karta -> heksagonalne celije (REQ-SW-595): sinusoidna (jednakopovrsinska) projekcija oko srednjeg
// meridijana, celija od 100 km² je kopno drzave ako joj centar lezi u granici drzave (Natural Earth).
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON = 111.32;
const GRID_MARGIN = 2;

function createProjection([lonMin, latMin, lonMax, latMax]) {
  const lon0 = (lonMin + lonMax) / 2;
  const project = (lon, lat) => ({ x: (lon - lon0) * KM_PER_DEG_LON * Math.cos((lat * Math.PI) / 180), y: (latMax - lat) * KM_PER_DEG_LAT });
  const corners = [[lonMin, latMin], [lonMax, latMin], [lonMin, latMax], [lonMax, latMax], [lonMin, (latMin + latMax) / 2], [lonMax, (latMin + latMax) / 2]];
  const xMin = Math.min(...corners.map(([lon, lat]) => project(lon, lat).x));
  const xMax = Math.max(...corners.map(([lon, lat]) => project(lon, lat).x));
  const heightKm = (latMax - latMin) * KM_PER_DEG_LAT;
  const unit = MAP_KM_PER_UNIT;
  const cols = Math.ceil((xMax - xMin) / unit / Math.sqrt(3)) + GRID_MARGIN * 2;
  const rows = Math.ceil(heightKm / unit / 1.5) + GRID_MARGIN * 2;
  const offsetX = GRID_MARGIN * Math.sqrt(3);
  const offsetY = GRID_MARGIN * 1.5;
  // Mapa (jedinice mreze) <-> geografske koordinate.
  const toMap = (lon, lat) => {
    const km = project(lon, lat);
    return { x: (km.x - xMin) / unit + offsetX, y: km.y / unit + offsetY };
  };
  const toGeo = (x, y) => {
    const lat = latMax - ((y - offsetY) * unit) / KM_PER_DEG_LAT;
    const lon = lon0 + ((x - offsetX) * unit + xMin) / (KM_PER_DEG_LON * Math.cos((lat * Math.PI) / 180));
    return { lon, lat };
  };
  return { cols, rows, toMap, toGeo };
}

function ringContains(ring, lon, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Poligoni drzave sa okvirom za brzu provjeru; MultiPolygon i Polygon.
function preparePolygons(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.map((rings) => {
    const lons = rings[0].map((point) => point[0]);
    const lats = rings[0].map((point) => point[1]);
    return { rings, box: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] };
  });
}

function polygonsContain(polygons, lon, lat) {
  return polygons.some(({ rings, box }) => lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3]
    && ringContains(rings[0], lon, lat) && !rings.slice(1).some((hole) => ringContains(hole, lon, lat)));
}

function neighbors(grid, cell) {
  const list = [];
  for (let direction = 0; direction < 6; direction += 1) {
    const next = neighborIndex(grid, cell, direction);
    if (next >= 0) list.push(next);
  }
  return list;
}

function components(grid, cells) {
  const pending = new Set(cells);
  const result = [];
  for (const start of cells) {
    if (!pending.has(start)) continue;
    pending.delete(start);
    const group = [start];
    for (let index = 0; index < group.length; index += 1) {
      neighbors(grid, group[index]).forEach((next) => {
        if (pending.has(next)) { pending.delete(next); group.push(next); }
      });
    }
    result.push(group);
  }
  return result.sort((left, right) => right.length - left.length);
}

// territories: [{ key, polygons }]. Ostrva i odvojeni djelovi kopna se uklanjaju (zadrzava se najveca kopnena
// cjelina; refine moze prije toga ispraviti vlasnike), a mali odvojeni komadi drzave (< minPiece celija) prelaze susjedu koji ih okruzuje.
function rasterizeTerritories(projection, territories, { minPiece = 25, refine = null } = {}) {
  const grid = createHexGrid(projection.cols, projection.rows);
  const owner = new Map();
  for (let cell = 0; cell < grid.size; cell += 1) {
    const col = cell % grid.cols;
    const row = (cell - col) / grid.cols;
    if (col < 2 || row < 2 || col >= grid.cols - 2 || row >= grid.rows - 2) continue;
    const { lon, lat } = projection.toGeo(cellCenterX(grid, cell), cellCenterY(grid, cell));
    const hit = territories.find((territory) => polygonsContain(territory.polygons, lon, lat));
    if (hit) owner.set(cell, hit.key);
  }
  refine?.(grid, owner);
  const [mainland = []] = components(grid, [...owner.keys()]);
  const keep = new Set(mainland);
  [...owner.keys()].forEach((cell) => { if (!keep.has(cell)) owner.delete(cell); });
  for (const territory of territories) {
    const pieces = components(grid, [...owner.keys()].filter((cell) => owner.get(cell) === territory.key));
    pieces.slice(1).filter((piece) => piece.length < minPiece).forEach((piece) => {
      const around = new Map();
      piece.forEach((cell) => neighbors(grid, cell).forEach((next) => {
        const key = owner.get(next);
        if (key && key !== territory.key) around.set(key, (around.get(key) ?? 0) + 1);
      }));
      const [best] = [...around].sort((left, right) => right[1] - left[1]);
      piece.forEach((cell) => (best ? owner.set(cell, best[0]) : owner.delete(cell)));
    });
  }
  const landCells = [...owner.keys()].sort((left, right) => left - right);
  return { grid, landCells, holders: landCells.map((cell) => owner.get(cell)) };
}

// Grad -> celija njegove drzave (najbliza ako tacka padne u more ili kod susjeda); celije se ne ponavljaju.
function placeCity(grid, projection, ownedCells, used, lat, lon) {
  const point = projection.toMap(lon, lat);
  const direct = cellAtPoint(grid, point.x, point.y);
  if (ownedCells.has(direct) && !used.has(direct)) return direct;
  let best = null;
  let bestDistance = Infinity;
  ownedCells.forEach((cell) => {
    if (used.has(cell)) return;
    const distance = Math.hypot(cellCenterX(grid, cell) - point.x, cellCenterY(grid, cell) - point.y);
    if (distance < bestDistance) { bestDistance = distance; best = cell; }
  });
  return best;
}

export { createProjection, placeCity, polygonsContain, preparePolygons, rasterizeTerritories };
