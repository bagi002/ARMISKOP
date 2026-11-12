import { SQRT3, cellAtPoint, cellCenterX, cellCenterY } from './hexGrid.js';
import { roadKey } from './decorSettings.js';
import { createRandom } from './prng.js';

// Putevi, pruge i mostovi (REQ-SW-338, REQ-SW-343): razapinjuce stablo gradova + veza do najblizeg
// susjeda, bez veza preko mora; put do glavnog grada je magistrala, pruge spajaju velike gradove.
// Rucne izmjene su po paru celija gradova (kljuc "celijaA-celijaB"), pa ne zavise od id-a grada.
const EXTRA_LINK_MAX_DISTANCE = 12 * SQRT3;
const MAX_SEA_SHARE = 0.25;
const LINE_SAMPLES = 12;
const CURVE_POINTS = 10;
const CURVE_BEND = 0.16;

function crossesSea(field, from, to) {
  let seaSamples = 0;
  for (let index = 1; index < LINE_SAMPLES; index += 1) {
    const t = index / LINE_SAMPLES;
    const cell = cellAtPoint(field.grid, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    if (cell < 0 || !field.landSet.has(cell)) seaSamples += 1;
  }
  return seaSamples / (LINE_SAMPLES - 1) > MAX_SEA_SHARE;
}

// Prim nad gradovima; veza preko mora ne postoji, pa ostrva ostaju zasebna stabla.
function spanningEdges(nodes, isAllowed) {
  const edges = [];
  const inTree = new Array(nodes.length).fill(false);
  for (let start = 0; start < nodes.length; start += 1) {
    if (inTree[start]) continue;
    inTree[start] = true;
    const best = nodes.map((node, index) => (index === start ? null : { from: start, distance: Infinity }));
    const relax = (from) => nodes.forEach((node, index) => {
      if (inTree[index]) return;
      const distance = Math.hypot(node.x - nodes[from].x, node.y - nodes[from].y);
      if (distance < best[index].distance && isAllowed(from, index)) best[index] = { from, distance };
    });
    relax(start);
    while (true) {
      let pick = -1;
      nodes.forEach((node, index) => {
        if (!inTree[index] && best[index].distance < Infinity && (pick < 0 || best[index].distance < best[pick].distance)) pick = index;
      });
      if (pick < 0) break;
      inTree[pick] = true;
      edges.push([best[pick].from, pick]);
      relax(pick);
    }
  }
  return edges;
}

function edgeKey(left, right) {
  return left < right ? `${left}-${right}` : `${right}-${left}`;
}

function curvePoints(from, to, seedText) {
  const random = createRandom(seedText);
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const bend = (random() - 0.5) * CURVE_BEND * length;
  const controlX = (from.x + to.x) / 2 - ((to.y - from.y) / length) * bend;
  const controlY = (from.y + to.y) / 2 + ((to.x - from.x) / length) * bend;
  return Array.from({ length: CURVE_POINTS + 1 }, (_, index) => {
    const t = index / CURVE_POINTS;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    return [a * from.x + b * controlX + c * to.x, a * from.y + b * controlY + c * to.y];
  });
}

function segmentIntersection(a, b, c, d) {
  const denominator = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (Math.abs(denominator) < 1e-12) return null;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / denominator;
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / denominator;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function boundsOf(points) {
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

function overlaps(left, right) {
  return left.minX <= right.maxX && right.minX <= left.maxX && left.minY <= right.maxY && right.minY <= left.maxY;
}

// Most na svakom presjeku linije puta ili pruge sa rijekom.
function findBridges(lines, rivers) {
  const riverBounds = rivers.map((river) => boundsOf(river.points));
  const bridges = [];
  for (const line of lines) {
    const lineBounds = boundsOf(line.points);
    rivers.forEach((river, riverIndex) => {
      if (!overlaps(lineBounds, riverBounds[riverIndex])) return;
      for (let i = 0; i < line.points.length - 1; i += 1) {
        for (let j = 0; j < river.points.length - 1; j += 1) {
          const hit = segmentIntersection(line.points[i], line.points[i + 1], river.points[j], river.points[j + 1]);
          if (!hit) continue;
          const angle = Math.atan2(line.points[i + 1][1] - line.points[i][1], line.points[i + 1][0] - line.points[i][0]);
          bridges.push({ x: hit[0], y: hit[1], angle, kind: line.kind });
        }
      }
    });
  }
  return bridges;
}

function roadOf(field, left, right) {
  return {
    key: roadKey(left.cell, right.cell),
    kind: left.isCapital || right.isCapital ? 'highway' : 'road',
    fromCityId: left.id,
    toCityId: right.id,
    points: curvePoints(left, right, `${field.seed}:road:${roadKey(left.cell, right.cell)}`)
  };
}

function buildRoadNetwork(field, cities, rivers, settings) {
  const { params, edits } = settings;
  const nodes = cities.map((city) => ({ ...city, x: cellCenterX(field.grid, city.cell), y: cellCenterY(field.grid, city.cell) }))
    .sort((left, right) => String(left.id).localeCompare(String(right.id), 'en', { numeric: true }));
  const allowedCache = new Map();
  const isAllowed = (left, right) => {
    const key = edgeKey(left, right);
    if (!allowedCache.has(key)) allowedCache.set(key, !crossesSea(field, nodes[left], nodes[right]));
    return allowedCache.get(key);
  };
  const roadKeys = new Map(spanningEdges(nodes, isAllowed).map(([left, right]) => [edgeKey(left, right), [left, right]]));
  nodes.forEach((node, index) => {
    if (!params.roadExtraLinks) return;
    let nearest = -1;
    nodes.forEach((other, otherIndex) => {
      if (otherIndex === index || roadKeys.has(edgeKey(index, otherIndex))) return;
      const distance = Math.hypot(other.x - node.x, other.y - node.y);
      if (distance > EXTRA_LINK_MAX_DISTANCE) return;
      if (nearest < 0 || distance < Math.hypot(nodes[nearest].x - node.x, nodes[nearest].y - node.y)) nearest = otherIndex;
    });
    if (nearest >= 0 && isAllowed(index, nearest)) roadKeys.set(edgeKey(index, nearest), [index, nearest]);
  });
  const removed = new Set(edits.roads.removed);
  const roads = [...roadKeys.values()].map(([left, right]) => roadOf(field, nodes[left], nodes[right]))
    .filter((road) => !removed.has(road.key));
  const nodeByCell = new Map(nodes.map((node) => [node.cell, node]));
  for (const [leftCell, rightCell] of edits.roads.added) {
    const left = nodeByCell.get(leftCell);
    const right = nodeByCell.get(rightCell);
    if (left && right && !roads.some((road) => road.key === roadKey(leftCell, rightCell))) roads.push({ ...roadOf(field, left, right), isManual: true });
  }

  const railNodes = nodes.filter((node) => Number(node.population) > params.railwayPopulation);
  const railAllowed = (left, right) => !crossesSea(field, railNodes[left], railNodes[right]);
  const railways = spanningEdges(railNodes, railAllowed).map(([left, right]) => ({
    kind: 'railway',
    fromCityId: railNodes[left].id,
    toCityId: railNodes[right].id,
    points: curvePoints(railNodes[left], railNodes[right], `${field.seed}:rail:${edgeKey(railNodes[left].id, railNodes[right].id)}`)
  }));

  return { roads, railways, bridges: findBridges([...roads, ...railways], rivers) };
}

export { buildRoadNetwork };
