import { buildOwnerPaths, resolveLabelPoints } from './mapEngine.js';

const MIN_SEA_PADDING = 5;
const SEA_PADDING_RATIO = 0.12;

function indexOwners(owners) {
  const order = [];
  const indexByOwner = new Map();
  owners.forEach((owner) => {
    if (owner === null || owner === undefined || indexByOwner.has(owner)) return;
    indexByOwner.set(owner, order.length);
    order.push(owner);
  });
  return { order, indexByOwner };
}

// Putanje (SVG d) po vlasniku za niz vlasnika poravnat sa celijama.
function buildOwnerGeometry(grid, cells, owners, { smoothing = 2 } = {}) {
  const { order, indexByOwner } = indexOwners(owners);
  const localByCell = new Map(cells.map((cell, local) => [cell, local]));
  const keyOfCell = (cell) => {
    const local = localByCell.get(cell);
    if (local === undefined) return -1;
    const index = indexByOwner.get(owners[local]);
    return index === undefined ? -1 : index;
  };
  const pathsByIndex = buildOwnerPaths(grid, cells, keyOfCell, smoothing);
  const labelsByIndex = resolveLabelPoints(grid, cells, keyOfCell);
  const paths = {};
  const labels = {};
  pathsByIndex.forEach((path, index) => {
    paths[order[index]] = path;
  });
  labelsByIndex.forEach((label, index) => {
    labels[order[index]] = label;
  });
  return { paths, labels };
}

function buildSilhouettePath(grid, cells) {
  const cellSet = new Set(cells);
  return buildOwnerPaths(grid, cells, (cell) => (cellSet.has(cell) ? 0 : -1), 2).get(0) ?? '';
}

// Pojas mora oko kopna srazmeran velicini mape.
function resolveCellsViewBox(domain) {
  const { minX, minY, width, height } = domain.bounds;
  const padding = Math.max(MIN_SEA_PADDING, Math.max(width, height) * SEA_PADDING_RATIO);
  return { x: minX - padding, y: minY - padding, width: width + padding * 2, height: height + padding * 2 };
}

export { buildOwnerGeometry, buildSilhouettePath, indexOwners, resolveCellsViewBox };
