// Prostor koji formacija treba da drži (REQ-SW-1377, REQ-SW-1434). Nacrtan je zatvorena linija u koordinatama mape,
// [[x, y], ...], a poslije pomjeranja granice spisak ćelija, { cells: [[od, do], ...] }, da susjedi nemaju ni rupu ni preklapanje.
const MIN_AREA_POINTS = 3;
const MAX_AREA_POINTS = 60;
const MAX_COORDINATE = 100000;
const MAX_AREA_RANGES = 5000;

const round = (value) => Math.round(value * 10) / 10;

// Ispravan niz tačaka ili null; server i ekran koriste istu provjeru.
function normalizeAreaPoints(value) {
  if (!Array.isArray(value) || value.length < MIN_AREA_POINTS || value.length > MAX_AREA_POINTS) return null;
  const isPoint = (point) => Array.isArray(point) && point.length === 2 && point.every((number) => typeof number === 'number' && Math.abs(number) <= MAX_COORDINATE);
  return value.every(isPoint) ? value.map(([x, y]) => [round(x), round(y)]) : null;
}

// Rasponi rastu i ne dodiruju se, pa isti prostor ima samo jedan zapis.
function normalizeAreaCells(value) {
  const ranges = value?.cells;
  if (!Array.isArray(ranges) || !ranges.length || ranges.length > MAX_AREA_RANGES) return null;
  const isOrdered = ranges.every((range, index) => Array.isArray(range) && range.length === 2 && range.every((cell) => Number.isInteger(cell) && cell >= 0)
    && range[0] <= range[1] && (index === 0 || range[0] > ranges[index - 1][1] + 1));
  return isOrdered ? { cells: ranges.map(([from, to]) => [from, to]) } : null;
}

const isCellArea = (area) => Boolean(area) && !Array.isArray(area);

function parseArea(text) {
  if (!text) return null;
  try {
    const value = JSON.parse(text);
    return isCellArea(value) ? normalizeAreaCells(value) : normalizeAreaPoints(value);
  } catch { return null; }
}

function toCellArea(cells) {
  const ranges = [];
  [...cells].map(Number).sort((left, right) => left - right).forEach((cell) => {
    const last = ranges.at(-1);
    if (last && cell <= last[1] + 1) last[1] = cell;
    else ranges.push([cell, cell]);
  });
  return { cells: ranges };
}

const listAreaCells = (area) => area.cells.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_value, step) => from + step));

// Linija povučena mišem ima stotine tačaka; ostaje najviše MAX_AREA_POINTS ravnomjerno uzetih.
function thinAreaPoints(points) {
  const step = Math.max(1, points.length / MAX_AREA_POINTS);
  const kept = [];
  for (let at = 0; at < points.length && kept.length < MAX_AREA_POINTS; at += step) kept.push(points[Math.floor(at)]);
  return normalizeAreaPoints(kept);
}

function isInsideArea([x, y], points) {
  let isInside = false;
  for (let index = 0, last = points.length - 1; index < points.length; last = index, index += 1) {
    const [ax, ay] = points[index];
    const [bx, by] = points[last];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) isInside = !isInside;
  }
  return isInside;
}

// Provjera ćelije za oba zapisa; pointOf: ćelija -> [x, y] u koordinatama mape.
function createAreaTest(area, pointOf) {
  if (!isCellArea(area)) return (cell) => isInsideArea(pointOf(cell), area);
  const cells = new Set(listAreaCells(area));
  return (cell) => cells.has(Number(cell));
}

export { MAX_AREA_POINTS, createAreaTest, isCellArea, isInsideArea, listAreaCells, normalizeAreaCells, normalizeAreaPoints, parseArea, thinAreaPoints, toCellArea };
