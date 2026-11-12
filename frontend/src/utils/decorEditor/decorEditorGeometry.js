// Geometrija editora detalja (REQ-SW-344): pojednostavljenje nacrtane linije, rastojanje do linije i
// pogodak najblizeg objekta (rijeka, jezero, put) u koordinatama mape.
function distanceToSegment(point, a, b) {
  const lengthSquared = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * (b[0] - a[0]) + (point[1] - a[1]) * (b[1] - a[1])) / lengthSquared));
  return Math.hypot(point[0] - (a[0] + (b[0] - a[0]) * t), point[1] - (a[1] + (b[1] - a[1]) * t));
}

function distanceToPolyline(point, points) {
  let best = Infinity;
  for (let index = 0; index < points.length - 1; index += 1) best = Math.min(best, distanceToSegment(point, points[index], points[index + 1]));
  return best;
}

// Ramer-Douglas-Peucker: rucna linija zadrzava oblik sa malo tacaka.
function simplifyPolyline(points, tolerance) {
  if (points.length <= 2) return points;
  let maxDistance = 0;
  let splitIndex = 0;
  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = distanceToSegment(points[index], points[0], points[points.length - 1]);
    if (distance > maxDistance) {
      maxDistance = distance;
      splitIndex = index;
    }
  }
  if (maxDistance <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplifyPolyline(points.slice(0, splitIndex + 1), tolerance).slice(0, -1), ...simplifyPolyline(points.slice(splitIndex), tolerance)];
}

function polylineLength(points) {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) length += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
  return length;
}

// Tacke za rucnu korekciju generisane rijeke: otprilike jedna na svakih `spacing` jedinica.
function resamplePolyline(points, spacing) {
  const result = [points[0]];
  let carried = 0;
  for (let index = 1; index < points.length; index += 1) {
    carried += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    if (carried >= spacing || index === points.length - 1) {
      result.push(points[index]);
      carried = 0;
    }
  }
  return result.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
}

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const [xi, yi] = polygon[index];
    const [xj, yj] = polygon[previous];
    if ((yi > point[1]) !== (yj > point[1]) && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Najblizi objekat u granici tolerance: { kind: 'river' | 'lake' | 'road', item } ili null.
function findDecorFeature(decor, point, tolerance, kinds = ['lake', 'river', 'road']) {
  let best = null;
  const consider = (kind, item, distance) => {
    if (distance <= tolerance && (!best || distance < best.distance)) best = { kind, item, distance };
  };
  if (kinds.includes('lake')) decor.lakes.forEach((lake) => consider('lake', lake, pointInPolygon(point, lake.points) ? 0 : distanceToPolyline(point, [...lake.points, lake.points[0]])));
  if (kinds.includes('river')) decor.rivers.forEach((river) => consider('river', river, distanceToPolyline(point, river.points)));
  if (kinds.includes('road')) decor.roads.forEach((road) => consider('road', road, distanceToPolyline(point, road.points) + 0.05));
  return best;
}

export { distanceToPolyline, findDecorFeature, polylineLength, resamplePolyline, simplifyPolyline };
