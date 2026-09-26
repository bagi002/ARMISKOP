import { buildMapLayout, buildSubdivisionLayout, collectOwnerNeighbors, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry, buildSilhouettePath, resolveCellsViewBox } from './mapRenderGeometry.js';

function anchorsToObject(anchors) {
  return Object.fromEntries([...anchors].map(([key, point]) => [key, { x: point.x, y: point.y }]));
}

function neighborsToObject(neighbors) {
  return Object.fromEntries([...neighbors].map(([key, set]) => [key, [...set]]));
}

function describeResult({ domain, keys, anchors, grid, cells }) {
  const { paths, labels } = buildOwnerGeometry(grid, cells, keys);
  return {
    cols: grid.cols,
    rows: grid.rows,
    cells,
    keys,
    anchors: anchorsToObject(anchors),
    bounds: domain.bounds,
    viewBox: resolveCellsViewBox(domain),
    paths,
    labels,
    silhouette: buildSilhouettePath(grid, cells),
    neighbors: neighborsToObject(collectOwnerNeighbors(domain, keys))
  };
}

// request.mode: 'continent' (ceo kontinent) ili 'subdivision' (teritorija jedne drzave).
function computeLayoutResult(request, cache = {}) {
  if (request.mode === 'subdivision') {
    const grid = createHexGrid(request.cols, request.rows);
    const layout = buildSubdivisionLayout({
      grid,
      cells: request.cells,
      states: request.entries,
      anchors: request.anchors,
      seed: request.seed
    });
    return describeResult({ domain: layout.domain, keys: layout.keys, anchors: layout.anchors, grid, cells: request.cells });
  }

  const layout = buildMapLayout({
    seed: request.seed,
    states: request.entries,
    anchors: request.anchors,
    wishes: request.wishes ?? [],
    cache
  });
  return describeResult({
    domain: layout.domain,
    keys: layout.keys,
    anchors: layout.anchors,
    grid: layout.domain.grid,
    cells: layout.continent.landCells
  });
}

export { computeLayoutResult };
