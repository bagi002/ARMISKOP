import { buildOwnerPaths } from '../mapEngine.js';

// Kozmeticki detalji kao Path2D (REQ-SW-341): prave se jednom po sceni, a crtaju se samo kada su
// vidljivi. Rijeke se dijele po sirini da bi se crtale sa nekoliko poteza umjesto po segmentu.
const RIVER_WIDTH_BUCKETS = [0.1, 0.16, 0.24, 0.34, 0.46, 0.58];

function polyline(path, points) {
  points.forEach(([x, y], index) => (index === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
}

function nearestBucket(width) {
  return RIVER_WIDTH_BUCKETS.reduce((best, bucket) => (Math.abs(bucket - width) < Math.abs(best - width) ? bucket : best));
}

function buildRiverPaths(rivers) {
  const byWidth = new Map();
  for (const river of rivers) {
    for (let index = 0; index < river.points.length - 1; index += 1) {
      const width = nearestBucket((river.widths[index] + river.widths[index + 1]) / 2);
      if (!byWidth.has(width)) byWidth.set(width, new Path2D());
      const path = byWidth.get(width);
      path.moveTo(river.points[index][0], river.points[index][1]);
      path.lineTo(river.points[index + 1][0], river.points[index + 1][1]);
    }
  }
  return [...byWidth.entries()].sort((left, right) => left[0] - right[0]).map(([width, path]) => ({ width, path }));
}

function buildPolygonPath(polygons) {
  const path = new Path2D();
  for (const points of polygons) {
    polyline(path, points);
    path.closePath();
  }
  return path;
}

function rotatedRect(x, y, w, h, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
    .map(([dx, dy]) => [x + dx * cos - dy * sin, y + dx * sin + dy * cos]);
}

function buildForestPatchPath(grid, forestCells) {
  const forestSet = new Set(forestCells);
  const d = buildOwnerPaths(grid, forestCells, (cell) => (forestSet.has(cell) ? 0 : -1), 2).get(0);
  return d ? new Path2D(d) : new Path2D();
}

function buildCrownPath(crowns, offset = 0) {
  const path = new Path2D();
  for (const [cx, cy, r] of crowns) {
    const x = cx + offset;
    const y = cy + offset * 1.2;
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, Math.PI * 2);
  }
  return path;
}

function buildWavePath(waves) {
  const path = new Path2D();
  for (const [x, y] of waves) {
    path.moveTo(x - 0.5, y);
    path.quadraticCurveTo(x - 0.25, y - 0.22, x, y);
    path.quadraticCurveTo(x + 0.25, y - 0.22, x + 0.5, y);
  }
  return path;
}

function buildLinePath(lines) {
  const path = new Path2D();
  lines.forEach((line) => polyline(path, line.points));
  return path;
}

function buildDecorPaths(grid, decor) {
  return {
    rivers: buildRiverPaths(decor.rivers),
    lakes: buildPolygonPath(decor.lakes.map((lake) => lake.points)),
    forestPatches: buildForestPatchPath(grid, decor.forests.cells),
    forestCrowns: buildCrownPath(decor.forests.crowns),
    forestShadows: buildCrownPath(decor.forests.crowns, 0.06),
    waves: buildWavePath(decor.waves),
    highways: buildLinePath(decor.roads.filter((road) => road.kind === 'highway')),
    roads: buildLinePath(decor.roads.filter((road) => road.kind !== 'highway')),
    railways: buildLinePath(decor.railways),
    bridges: buildPolygonPath(decor.bridges.map((bridge) => rotatedRect(bridge.x, bridge.y, 0.55, 0.24, bridge.angle))),
    settlements: buildPolygonPath(decor.settlements.flatMap((settlement) => settlement.blocks
      .map((block) => rotatedRect(block.x, block.y, block.w, block.h, block.angle))))
  };
}

export { buildDecorPaths };
