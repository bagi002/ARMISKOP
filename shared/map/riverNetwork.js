import { SQRT3 } from './hexGrid.js';
import { createRandom } from './prng.js';
import { generatedRiverShape, lakeShape, manualRiverShape, riverWidth, seaOutlet } from './riverGeometry.js';
import { resolveSeaDirection } from './terrainField.js';

// Rijeke i jezera (REQ-SW-336, REQ-SW-343, REQ-SW-344): izvori na celijama sa najduzim tokom do mora,
// tok niz slivove, pritoke se ulivaju, sirina raste sa protokom; dio rijeka zavrsava u jezeru.
// Rucne izmjene: uklonjene rijeke se ne crtaju (pritoke tada teku same do mora), rucne se dodaju.
const LAND_CELLS_PER_RIVER = 320;
const MIN_SOURCE_SPACING = 6 * SQRT3;
const MIN_TRIBUTARY_SHARE = 0.75;
const MAX_TRIBUTARIES_PER_RIVER = 0.8;
const LAKE_SOURCE_COAST_DISTANCE = 5;
const RIVER_NAMES = [
  'Bistrica', 'Zelenka', 'Studena', 'Crnica', 'Jasenica', 'Ljuta', 'Brzava', 'Tisovac', 'Rakita', 'Vrbanja',
  'Bijela', 'Ribnica', 'Kamenica', 'Lomnica', 'Dubrava', 'Srebrna', 'Hladnica', 'Modra', 'Glavica', 'Rudnica',
  'Lipovka', 'Breznica', 'Mirna', 'Vijara', 'Sitnica', 'Grabovica', 'Jelovka', 'Kostura', 'Zlatica', 'Borovka'
];

function riverKeyOf(field, source) {
  return `r${field.domain.cells[source]}`;
}

function pickSources(field, count, minLength, random) {
  const { domain, flowLength, height } = field;
  const candidates = [];
  for (let local = 0; local < domain.count; local += 1) {
    if (flowLength[local] >= minLength) candidates.push({ local, score: flowLength[local] + height[local] * 6 + random() * 3 });
  }
  candidates.sort((left, right) => right.score - left.score || left.local - right.local);
  const chosen = [];
  for (const { local } of candidates) {
    if (chosen.length >= count * 3) break;
    const isSpaced = chosen.every((other) => Math.hypot(domain.x[other] - domain.x[local], domain.y[other] - domain.y[local]) >= MIN_SOURCE_SPACING);
    if (isSpaced) chosen.push(local);
  }
  return chosen;
}

function traceDownstream(field, source, riverIdAt) {
  const path = [source];
  let current = source;
  while (path.length <= field.domain.count) {
    const next = field.downstream[current];
    if (next < 0) return { path, end: 'sea', joinLocal: -1 };
    if (riverIdAt[next] >= 0) return { path, end: 'join', joinLocal: next, joinRiverId: riverIdAt[next] };
    path.push(next);
    current = next;
  }
  return { path, end: 'sea', joinLocal: -1 };
}

// Jezero: posljednja celija u prvih 60% toka koja je bar 3 celije od mora.
function cutForLake(field, path) {
  for (let index = Math.floor(path.length * 0.6); index >= 3; index -= 1) {
    if (field.coastDistance[path[index]] >= 3) return index + 1;
  }
  return 0;
}

function traceRivers(field, params, removed, random) {
  const { domain } = field;
  const target = Math.round((domain.count / LAND_CELLS_PER_RIVER) * params.riverDensity);
  const riverIdAt = new Int32Array(domain.count).fill(-1);
  const nextAt = new Int32Array(domain.count).fill(-1);
  const rivers = [];
  if (target <= 0) return { rivers, nextAt };
  for (const source of pickSources(field, target, params.riverMinLength, random)) {
    const mainCount = rivers.filter((river) => river.end !== 'join').length;
    const tributaryCount = rivers.length - mainCount;
    if (mainCount >= target || riverIdAt[source] >= 0 || removed.has(riverKeyOf(field, source))) continue;
    const traced = traceDownstream(field, source, riverIdAt);
    let { path, end, joinLocal } = traced;
    if (end === 'join' && tributaryCount >= Math.ceil(target * MAX_TRIBUTARIES_PER_RIVER)) continue;
    const minimum = end === 'join' ? Math.max(6, Math.round(params.riverMinLength * MIN_TRIBUTARY_SHARE)) : params.riverMinLength;
    if (path.length < minimum) continue;
    const wantsLake = end !== 'join' && field.coastDistance[source] >= LAKE_SOURCE_COAST_DISTANCE && random() < params.lakeShare;
    const cut = wantsLake ? cutForLake(field, path) : 0;
    const lakeKey = cut > 0 ? `l${domain.cells[path[cut - 1]]}` : null;
    if (cut > 0 && !removed.has(lakeKey)) {
      path = path.slice(0, cut);
      end = 'lake';
      joinLocal = -1;
    }
    const id = rivers.length;
    path.forEach((local, index) => {
      riverIdAt[local] = id;
      nextAt[local] = index + 1 < path.length ? path[index + 1] : end === 'join' ? joinLocal : end === 'lake' ? -2 : -1;
    });
    rivers.push({ id, key: riverKeyOf(field, source), path, end, joinLocal, joinRiverId: traced.joinRiverId ?? -1, lakeKey: end === 'lake' ? lakeKey : null });
  }
  return { rivers, nextAt };
}

function accumulateFlow(rivers, nextAt, count) {
  const flow = new Float64Array(count);
  for (const river of rivers) {
    let current = river.path[0];
    let steps = 0;
    while (current >= 0 && steps <= count) {
      steps += 1;
      flow[current] += steps;
      current = nextAt[current];
    }
  }
  return flow;
}

function generatedGeometry(field, river, flow, meander) {
  const { domain } = field;
  const last = river.path[river.path.length - 1];
  const raw = river.path.map((local) => [domain.x[local], domain.y[local]]);
  const rawWidths = river.path.map((local) => riverWidth(flow[local]));
  if (river.end === 'join') {
    raw.push([domain.x[river.joinLocal], domain.y[river.joinLocal]]);
    rawWidths.push(riverWidth(flow[river.joinLocal]));
  } else if (river.end === 'sea') {
    raw.push(seaOutlet(domain, last, resolveSeaDirection(domain, last)));
    rawWidths.push(rawWidths[rawWidths.length - 1]);
  }
  return generatedRiverShape(raw, rawWidths, meander, `${field.seed}:${river.key}`);
}

function nearestOnPolyline(point, points) {
  let best = points[0];
  let bestDistance = Infinity;
  for (let index = 0; index < points.length - 1; index += 1) {
    const [ax, ay] = points[index];
    const [bx, by] = points[index + 1];
    const lengthSquared = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((point[0] - ax) * (bx - ax) + (point[1] - ay) * (by - ay)) / lengthSquared));
    const candidate = [ax + (bx - ax) * t, ay + (by - ay) * t];
    const distance = Math.hypot(candidate[0] - point[0], candidate[1] - point[1]);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

// Usce pritoke se lijepi na izglađenu glavnu rijeku (glavna ne prolazi tacno kroz centar celije).
function snapTributaries(rivers, shapes) {
  rivers.forEach((river, index) => {
    if (river.end !== 'join' || !shapes[river.joinRiverId]) return;
    const points = shapes[index].points;
    points[points.length - 1] = nearestOnPolyline(points[points.length - 1], shapes[river.joinRiverId].points);
  });
}

// settings: normalizovana podesavanja detalja (decorSettings).
function buildRivers(field, settings) {
  const { params, edits } = settings;
  const random = createRandom(`${field.seed}:rivers`);
  const removedRivers = new Set(edits.rivers.removed);
  const removedLakes = new Set(edits.lakes.removed);
  const { rivers, nextAt } = traceRivers(field, params, new Set([...removedRivers, ...removedLakes]), random);
  const flow = accumulateFlow(rivers, nextAt, field.domain.count);
  const nameOffset = Math.floor(random() * RIVER_NAMES.length);
  const byLength = [...rivers].sort((left, right) => right.path.length - left.path.length || left.id - right.id);
  const usedNames = new Set(edits.rivers.added.map((river) => river.name).filter(Boolean));
  const freeNames = RIVER_NAMES.map((_, index) => RIVER_NAMES[(index + nameOffset) % RIVER_NAMES.length]).filter((name) => !usedNames.has(name));
  const takeName = (rank) => freeNames[rank % Math.max(1, freeNames.length)] + (rank >= freeNames.length ? ` ${Math.floor(rank / freeNames.length) + 1}` : '');
  const nameByKey = new Map(byLength.map((river, rank) => [river.key, takeName(rank)]));

  const shapes = rivers.map((river) => generatedGeometry(field, river, flow, params.riverMeander));
  snapTributaries(rivers, shapes);
  const result = rivers.map((river, index) => ({
    key: river.key, name: nameByKey.get(river.key), end: river.end, cellCount: river.path.length, isManual: false, ...shapes[index]
  }));
  edits.rivers.added.forEach((river, index) => {
    const shape = manualRiverShape(river.points);
    result.push({ key: `m:${river.id}`, name: river.name || takeName(rivers.length + index), end: 'manual', cellCount: Math.round(shape.points.length / 3), isManual: true, rawPoints: river.points, ...shape });
  });

  const lakes = rivers.filter((river) => river.end === 'lake').map((river) => {
    const last = river.path[river.path.length - 1];
    const x = field.domain.x[last];
    const y = field.domain.y[last];
    return { key: river.lakeKey, x, y, isManual: false, points: lakeShape(x, y, `${field.seed}:${river.lakeKey}`) };
  });
  for (const lake of edits.lakes.added) {
    lakes.push({ key: `j:${lake.id}`, x: lake.x, y: lake.y, isManual: true, size: lake.size, points: lakeShape(lake.x, lake.y, `${field.seed}:j:${lake.id}`, lake.size) });
  }
  return { rivers: result, lakes: lakes.filter((lake) => lake.isManual || !removedLakes.has(lake.key)) };
}

export { buildRivers };
