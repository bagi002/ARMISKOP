import { MAP_KM_PER_UNIT, cellAtPoint, createDefaultDecorSettings, neighborIndex } from '../../../shared/map/index.js';

// Dekor stvarne mape (REQ-SW-595): rijeke i jezera iz Natural Earth kao rucne izmjene dekora, sume iz generatora.
const RIVER_NAMES = Object.freeze({
  Danube: 'Dunav', Rhine: 'Rajna', Elbe: 'Laba', Oder: 'Odra', Vistula: 'Visla', Main: 'Majna', Moselle: 'Mozel', Mosel: 'Mozel',
  Meuse: 'Meza', Maas: 'Meza', Scheldt: 'Selda', Seine: 'Sena', Loire: 'Loara', Garonne: 'Garona', Rhone: 'Rona', 'Rhône': 'Rona',
  Saone: 'Sona', 'Saône': 'Sona', Ebro: 'Ebro', Tagus: 'Taho', Tajo: 'Taho', Douro: 'Duero', Duero: 'Duero', Guadalquivir: 'Gvadalkivir',
  Guadiana: 'Gvadijana', Minho: 'Minjo', Inn: 'In', Neckar: 'Nekar', Weser: 'Vezer', Warta: 'Varta', Bug: 'Bug', Vltava: 'Vltava',
  Morava: 'Morava', Vah: 'Vah', 'Váh': 'Vah', Tisza: 'Tisa', Drava: 'Drava', Mur: 'Mura', Aare: 'Are', Dordogne: 'Dordonja',
  Glomma: 'Gloma', Glama: 'Gloma', 'Göta': 'Geta', Klaralven: 'Klara', 'Dalalven': 'Dal', Torne: 'Torne', Kemijoki: 'Kemi',
  Oulujoki: 'Oulu', Kokemaenjoki: 'Kokemeki', 'Ume': 'Ume', Lule: 'Lule', Indalsalven: 'Indal', Angermanalven: 'Angerman'
});
const MAX_RIVERS = 110;
const MAX_LAKES = 100;
const MIN_LAKE_KM2 = 60;
// Jezera razvedenih obala (npr. Saimaa) nisu krugovi, pa krug iste povrsine djeluje preveliko.
const LAKE_RADIUS_SHARE = 0.75;

const round = (value) => Math.round(value * 100) / 100;

function lineStrings(geometry) {
  if (!geometry) return [];
  return geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
}

// Tacke rijeke u jedinicama mape; zadrzava se najduzi niz tacaka nad kopnom, prorijedjen na ~1 jedinicu.
// reach: granicna rijeka se zadrzava i kad joj tacka padne u celiju odmah do kopna mape.
function riverPoints(line, projection, grid, land, reach = false) {
  const onMap = (cell) => land.has(cell) || (reach && [0, 1, 2, 3, 4, 5].some((direction) => land.has(neighborIndex(grid, cell, direction))));
  const runs = [];
  let current = [];
  line.forEach(([lon, lat]) => {
    const point = projection.toMap(lon, lat);
    if (onMap(cellAtPoint(grid, point.x, point.y))) {
      const last = current.at(-1);
      if (!last || Math.hypot(last[0] - point.x, last[1] - point.y) >= 1) current.push([round(point.x), round(point.y)]);
    } else if (current.length) { runs.push(current); current = []; }
  });
  if (current.length) runs.push(current);
  return runs.sort((left, right) => right.length - left.length)[0] ?? [];
}

function ringArea(ring, projection) {
  let sum = 0;
  const points = ring.map(([lon, lat]) => projection.toMap(lon, lat));
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    sum += point.x * next.y - next.x * point.y;
  });
  return { area: Math.abs(sum) / 2, center: points.reduce((acc, point) => ({ x: acc.x + point.x / points.length, y: acc.y + point.y / points.length }), { x: 0, y: 0 }) };
}

// Dugo jezero (npr. Balaton) je niz manjih krugova umjesto jednog kruga iste povrsine.
function shapeLongLakes(lakes, projection, shapes = []) {
  shapes.forEach(({ center, radiusKm, circles }, shapeIndex) => {
    const middle = projection.toMap(center[1], center[0]);
    lakes.added = lakes.added.filter((lake) => Math.hypot(lake.x - middle.x, lake.y - middle.y) * MAP_KM_PER_UNIT > radiusKm);
    circles.forEach(([lat, lon, size], index) => {
      const point = projection.toMap(lon, lat);
      lakes.added.push({ id: `d${shapeIndex + 1}x${index + 1}`, x: round(point.x), y: round(point.y), size });
    });
  });
}

function buildRealDecor({ projection, grid, landCells, rivers, lakes, forestShare = 0.18, options = {} }) {
  const skipped = new Set(options.skipRivers ?? []);
  const land = new Set(landCells);
  const settings = createDefaultDecorSettings(null);
  settings.params = { ...settings.params, riverDensity: 0, lakeShare: 0, forestShare };
  const added = [];
  (rivers?.features ?? [])
    .filter((feature) => feature.properties?.featurecla !== 'Lake Centerline')
    .sort((left, right) => (left.properties?.scalerank ?? 9) - (right.properties?.scalerank ?? 9))
    .forEach((feature) => lineStrings(feature.geometry).forEach((line) => {
      const points = riverPoints(line, projection, grid, land, options.borderRivers);
      if (points.length < 3 || added.length >= MAX_RIVERS) return;
      const raw = feature.properties?.name ?? '';
      if (skipped.has(raw)) return;
      added.push({ id: `r${added.length + 1}`, name: (options.riverNames?.[raw] ?? RIVER_NAMES[raw] ?? raw).slice(0, 40), points: points.slice(0, 400) });
    }));
  settings.edits.rivers.added = added;
  const unitKm2 = 100 / (1.5 * Math.sqrt(3));
  settings.edits.lakes.added = (lakes?.features ?? []).flatMap((feature) => {
    const polygons = feature.geometry?.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry?.coordinates ?? [];
    return polygons.map((rings) => ringArea(rings[0], projection));
  })
    .filter(({ area, center }) => area * unitKm2 >= MIN_LAKE_KM2 && land.has(cellAtPoint(grid, center.x, center.y)))
    .sort((left, right) => right.area - left.area)
    .slice(0, MAX_LAKES)
    .map(({ area, center }, index) => ({ id: `j${index + 1}`, x: round(center.x), y: round(center.y), size: round(Math.max(0.6, LAKE_RADIUS_SHARE * Math.sqrt(area / Math.PI))) }));
  shapeLongLakes(settings.edits.lakes, projection, options.longLakes);
  return settings;
}

export { buildRealDecor };
