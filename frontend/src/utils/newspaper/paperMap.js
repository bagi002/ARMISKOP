import { unpackRanges, unpackValues } from '../../../../shared/chronicle/cellRuns.js';
import { cellCenterX, cellCenterY, createHexGrid } from '../mapEngine.js';
import { buildOwnerGeometry, buildSilhouettePath } from '../mapRenderGeometry.js';

// Novinska karta (REQ-SW-1381): granice na dan izdanja, istaknute države iz vijesti i zemljište koje je promijenilo vlasnika.
const FRAME_PADDING = 0.14;
const MIN_FRAME = 16;
const MIN_LABEL_SHARE = 0.004;
const LETTER_WIDTH = 7.4;
const cache = new WeakMap();

function prepareNewsMap(record) {
  if (cache.has(record)) return cache.get(record);
  const grid = createHexGrid(record.cols, record.rows);
  const cells = unpackRanges(record.land);
  const holders = unpackValues(record.holders).map(Number);
  const previous = record.previous ? unpackValues(record.previous).map(Number) : null;
  const changed = holders.map((holder, local) => (previous?.length === holders.length && previous[local] !== holder ? 'changed' : null));
  const cellsByState = new Map();
  cells.forEach((cell, local) => {
    const holder = holders[local];
    if (!(holder > 0)) return;
    if (!cellsByState.has(holder)) cellsByState.set(holder, []);
    cellsByState.get(holder).push(cell);
  });
  const news = {
    grid, cells, cellsByState,
    names: new Map(Object.entries(record.states ?? {}).map(([id, name]) => [Number(id), name])),
    cities: new Map((record.cities ?? []).map((city) => [Number(city.id), { ...city, x: cellCenterX(grid, city.cell), y: cellCenterY(grid, city.cell) }])),
    changedCells: cells.filter((cell, local) => changed[local]),
    holders, changed, geometry: null
  };
  cache.set(record, news);
  return news;
}

// Putanje se računaju tek kad se karta iscrtava; jednom za sve karte u izdanju.
function newsMapGeometry(news) {
  if (!news.geometry) {
    const owners = buildOwnerGeometry(news.grid, news.cells, news.holders.map(String));
    news.geometry = {
      silhouette: buildSilhouettePath(news.grid, news.cells),
      regions: owners.paths,
      labels: owners.labels,
      changed: news.changedCells.length ? buildOwnerGeometry(news.grid, news.cells, news.changed, { smoothing: 1 }).paths.changed ?? null : null
    };
  }
  return news.geometry;
}

function boundsOf(grid, cells) {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const cell of cells) {
    const x = cellCenterX(grid, cell);
    const y = cellCenterY(grid, cell);
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
  }
  return box;
}

// Bez država kadar je cijela mapa.
function frameOfStates(news, stateIds) {
  const cells = stateIds.flatMap((id) => news.cellsByState.get(id) ?? []);
  const box = boundsOf(news.grid, cells.length ? cells : news.cells);
  const pad = Math.max(box.maxX - box.minX, box.maxY - box.minY) * FRAME_PADDING;
  const width = Math.max(MIN_FRAME, box.maxX - box.minX + pad * 2);
  const height = Math.max(MIN_FRAME, box.maxY - box.minY + pad * 2);
  const frame = { x: (box.minX + box.maxX - width) / 2, y: (box.minY + box.maxY - height) / 2, width, height };
  return { ...frame, hasChanges: news.changedCells.some((cell) => insideFrame(frame, cellCenterX(news.grid, cell), cellCenterY(news.grid, cell))) };
}

function insideFrame(frame, x, y) {
  return x >= frame.x && x <= frame.x + frame.width && y >= frame.y && y <= frame.y + frame.height;
}

// Kadar proširen na odnos stranica slike, da ništa ne bude razvučeno ni odsječeno.
function fitFrame(frame, ratio) {
  const height = Math.max(frame.height, frame.width * ratio);
  const width = height / ratio;
  return { x: frame.x - (width - frame.width) / 2, y: frame.y - (height - frame.height) / 2, width, height };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function labelBox(x, y, text, scale) {
  const width = text.length * LETTER_WIDTH * scale;
  return { x: x - width / 2, y: y - 8 * scale, width, height: 16 * scale };
}

// Natpisi država koje zauzimaju dovoljno kadra; istaknute imaju prednost, a natpisi se ne preklapaju.
function layoutMapLabels(news, view, { stateIds, cityIds, scale }) {
  const placed = [];
  const cities = cityIds.map((id) => news.cities.get(id)).filter((city) => city && insideFrame(view, city.x, city.y))
    .map((city) => ({ id: city.id, name: city.name, x: city.x, y: city.y }));
  cities.forEach((city) => placed.push(labelBox(city.x, city.y - 11 * scale, city.name, scale)));
  const inView = [...news.cellsByState].map(([id, cells]) => {
    const points = cells.map((cell) => [cellCenterX(news.grid, cell), cellCenterY(news.grid, cell)]).filter(([x, y]) => insideFrame(view, x, y));
    return { id, name: news.names.get(id), points, isMain: stateIds.includes(id) };
  }).filter((state) => state.name && state.points.length > view.width * view.height * MIN_LABEL_SHARE * (state.isMain ? 0.1 : 1))
    .sort((a, b) => Number(b.isMain) - Number(a.isMain) || b.points.length - a.points.length);
  const labels = [];
  inView.forEach(({ id, name, points, isMain }) => {
    // Sredina najšireg dijela države; kad je van kadra, sredina vidljivog dijela.
    const center = newsMapGeometry(news).labels[String(id)];
    const isCenterShown = center && insideFrame(view, center.x, center.y);
    const meanX = isCenterShown ? center.x : points.reduce((sum, [x]) => sum + x, 0) / points.length;
    const meanY = isCenterShown ? center.y : points.reduce((sum, [, y]) => sum + y, 0) / points.length;
    const half = (name.length * LETTER_WIDTH * scale) / 2 + 3 * scale;
    const x = Math.min(view.x + view.width - half, Math.max(view.x + half, meanX));
    const y = Math.min(view.y + view.height - 12 * scale, Math.max(view.y + 12 * scale, meanY));
    const box = labelBox(x, y, name, scale);
    if (placed.some((other) => overlaps(box, other))) return;
    placed.push(box);
    labels.push({ id, name, x, y, isMain });
  });
  return { labels, cities };
}

function mapNames(news, stateIds) {
  return stateIds.map((id) => news.names.get(id)).filter(Boolean);
}

export { fitFrame, frameOfStates, layoutMapLabels, mapNames, newsMapGeometry, prepareNewsMap };
