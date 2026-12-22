// Prostor koji formacija treba da drži (REQ-SW-1377): zatvorena linija u koordinatama mape, [[x, y], ...].
const MIN_AREA_POINTS = 3;
const MAX_AREA_POINTS = 60;
const MAX_COORDINATE = 100000;

const round = (value) => Math.round(value * 10) / 10;

// Ispravan niz tačaka ili null; server i ekran koriste istu provjeru.
function normalizeAreaPoints(value) {
  if (!Array.isArray(value) || value.length < MIN_AREA_POINTS || value.length > MAX_AREA_POINTS) return null;
  const isPoint = (point) => Array.isArray(point) && point.length === 2 && point.every((number) => typeof number === 'number' && Math.abs(number) <= MAX_COORDINATE);
  return value.every(isPoint) ? value.map(([x, y]) => [round(x), round(y)]) : null;
}

function parseAreaPoints(text) {
  if (!text) return null;
  try { return normalizeAreaPoints(JSON.parse(text)); } catch { return null; }
}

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

export { MAX_AREA_POINTS, isInsideArea, normalizeAreaPoints, parseAreaPoints, thinAreaPoints };
