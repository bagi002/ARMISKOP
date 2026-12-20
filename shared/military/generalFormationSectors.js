import { cellCenterX, cellCenterY } from '../map/hexGrid.js';
import { createDomainContext, findNearestLocal } from '../map/domainContext.js';
import { partitionCells } from '../map/zoneGrowth.js';
import { holderOf } from './generalGeometry.js';
import { buildGroundFormationTree } from './generalFormationTree.js';

// Teritorijalni sektori formacija (Issue #690): svaka brigada, divizija i armija dobija
// povezan komad teritorije. Podjela ide rekurzivno od vrha, rastom iz jednog sjedista
// (teziste garnizona), pa zona nije rascjepkana. Jaca formacija dobija veci dio.

function listOwnCells(world) {
  if (!world.holderByCell || !world.ownStates) return [];
  const cells = [];
  for (const [cell, holder] of world.holderByCell) {
    if (world.ownStates.has(Number(holder))) cells.push(Number(cell));
  }
  return cells.sort((left, right) => left - right);
}

function snapCell(world, cells, x, y) {
  if (!cells.length) return null;
  const domain = createDomainContext(world.grid, cells);
  const local = findNearestLocal(domain, x, y);
  return local >= 0 ? cells[local] : cells[0];
}

function seedOf(world, node, cells) {
  const allowed = cells instanceof Set ? cells : new Set(cells);
  const list = cells instanceof Set ? [...cells] : cells;
  const anchors = (node.cells ?? []).map(Number).filter((cell) => allowed.has(cell));
  const source = anchors.length ? anchors : list;
  if (!source.length) return null;
  const x = source.reduce((sum, cell) => sum + cellCenterX(world.grid, cell), 0) / source.length;
  const y = source.reduce((sum, cell) => sum + cellCenterY(world.grid, cell), 0) / source.length;
  return snapCell(world, list, x, y);
}

function splitSectors(world, parentCells, members) {
  const sources = members.map((node) => {
    const seed = seedOf(world, node, parentCells);
    return {
      id: node.id,
      x: seed === null ? 0 : cellCenterX(world.grid, seed),
      y: seed === null ? 0 : cellCenterY(world.grid, seed),
      weight: Math.max(1, node.strength || node.units.length),
      cells: seed === null ? [] : [seed]
    };
  }).filter((source) => source.cells.length);
  return partitionCells(world.grid, parentCells, sources);
}

function partitionMembers(world, cells, members) {
  return splitSectors(world, cells, members);
}

function planFormationSectors(world, tree = buildGroundFormationTree(world)) {
  const territory = listOwnCells(world);
  const sectors = new Map();
  if (!territory.length || !tree.roots.length) return { territory, sectors, tree };
  const descend = (parentCells, members) => {
    splitSectors(world, parentCells, members).forEach((cells, id) => {
      sectors.set(id, cells);
      const node = tree.nodes.get(id);
      if (node?.children.length) descend(cells, node.children.filter((child) => child.units.length));
    });
  };
  descend(territory, tree.roots);
  return { territory, sectors, tree };
}

function cityInSector(post, cells) {
  const set = cells instanceof Set ? cells : new Set(cells);
  return set.has(Number(post.center));
}

function sectorCities(posts, cells) {
  return posts.filter((post) => cityInSector(post, cells));
}

function ownCell(world, cell) {
  return world.ownStates?.has(holderOf(world, cell));
}

export { cityInSector, listOwnCells, ownCell, partitionMembers, planFormationSectors, sectorCities, seedOf };
