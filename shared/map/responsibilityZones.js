import { cellCenterX, cellCenterY } from './hexGrid.js';
import { partitionCells } from './zoneGrowth.js';
import { holderKeySet } from './zoneTerritory.js';
import { ZONE_SPLIT, collectDomainRoots, isAirZoneNode, isZoneFormation, resolveZoneDomain } from './zoneDomains.js';

// Zona odgovornosti formacija (REQ-SW-1246): rekurzivna particija od vrha. Najvise jedinice jedne
// drzave dijele sve celije koje ta drzava drzi; svaka formacija dijeli svoju zonu medju direktnom
// djecom. Polozaj jedinice je njena celija, a formacije teziste celija njenih jedinica na mapi;
// snaga je broj vojnika (ili ljudi). Dijete bez polozaja ne dobija zonu. Samostalni bataljon
// (jedinica pored formacija istog roditelja) nema zonu (Issue #665).

function childrenIndex(nodes) {
  const children = new Map();
  nodes.forEach((node) => {
    const key = node.parentId ?? null;
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(node);
  });
  return children;
}

function hasCell(node) {
  return node.cell !== null && node.cell !== undefined;
}

// Teziste celija svih jedinica sa celijom u podstablu cvora; null kada ih nema.
function resolvePosition(grid, children, node) {
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  const visit = (entry) => {
    if (hasCell(entry)) {
      sumX += cellCenterX(grid, Number(entry.cell));
      sumY += cellCenterY(grid, Number(entry.cell));
      count += 1;
    }
    (children.get(entry.id) ?? []).forEach(visit);
  };
  visit(node);
  return count ? { x: sumX / count, y: sumY / count } : null;
}

// Celije svih jedinica u podstablu cvora: svaka jedinica mora biti u zoni svoje formacije (Issue #680).
function collectUnitCells(children, node) {
  const cells = [];
  const visit = (entry) => {
    if (hasCell(entry)) cells.push(Number(entry.cell));
    (children.get(entry.id) ?? []).forEach(visit);
  };
  visit(node);
  return cells;
}

function resolveStrength(node) {
  const soldiers = Number(node.soldiers) || 0;
  return soldiers > 0 ? soldiers : Number(node.personnel) || 0;
}

// Samostalni bataljon ne pokriva teritoriju kad su na istom nivou formacije (Issue #665);
// bataljoni unutar brigade i dalje dijele njenu zonu medju sobom.
function zoneMembers(members) {
  const formations = members.filter(isZoneFormation);
  return formations.length ? formations : members;
}

function splitAmong(grid, children, parentCells, allMembers) {
  const members = zoneMembers(allMembers);
  const sources = members.map((node) => ({
    id: node.id, weight: resolveStrength(node), cells: collectUnitCells(children, node), ...resolvePosition(grid, children, node)
  }));
  return partitionCells(grid, parentCells, sources);
}

// Celije koje drzava drzi (holderKeys poravnat sa landCells). KF uzima i celije clanica (Issue #660).
function listStateCells(landCells, holderKeys, stateId, states) {
  const keys = holderKeySet(stateId, states);
  return landCells.filter((_cell, local) => keys.has(String(holderKeys[local]))).map(Number);
}

function topNodesOf(nodes, stateId) {
  return nodes.filter((node) => (node.parentId ?? null) === null && Number(node.stateId) === Number(stateId));
}

function unionCells(lists) {
  return [...new Set(lists.flat())].sort((left, right) => left - right);
}

// Sve zone jedne drzave: Map id -> celije (za svaki cvor drzave). Svaki domen (kopneni, vazdusni, PVO)
// nezavisno pokriva teritoriju; mjesovita RV i PVO formacija dobija uniju zona svoje djece.
function buildStateZones({ grid, landCells, holderKeys, nodes, stateId, states = [] }) {
  const children = childrenIndex(nodes);
  const zones = new Map();
  const descend = (parentCells, members) => {
    splitAmong(grid, children, parentCells, members).forEach((cells, id) => {
      zones.set(id, cells);
      const next = children.get(id) ?? [];
      if (next.length) descend(cells, next);
    });
  };
  const stateCells = listStateCells(landCells, holderKeys, stateId, states);
  const tops = topNodesOf(nodes, stateId);
  collectDomainRoots(tops, children).forEach((group) => descend(stateCells, group));
  const fillSplit = (node, insideSplit) => {
    if (resolveZoneDomain(node, children, { insideSplit }) !== ZONE_SPLIT) return zones.get(node.id) ?? [];
    const cells = unionCells((children.get(node.id) ?? []).map((child) => fillSplit(child, true)));
    zones.set(node.id, cells);
    return cells;
  };
  tops.forEach((node) => fillSplit(node, false));
  return zones;
}

// Zona jednog cvora: dijeli se samo duz lanca od korijena domena do njega (isti rezultat kao buildStateZones).
function resolveResponsibilityZone({ grid, landCells, holderKeys, nodes, unitId, states = [] }) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const target = byId.get(unitId);
  if (!target) return [];
  const chain = [];
  for (let node = target; node; node = byId.get(node.parentId)) chain.unshift(node);
  const children = childrenIndex(nodes);
  const rootIndex = chain.findIndex((node, index) => resolveZoneDomain(node, children, { insideSplit: index > 0 }) !== ZONE_SPLIT);
  if (rootIndex < 0) {
    return unionCells((children.get(target.id) ?? [])
      .map((child) => resolveResponsibilityZone({ grid, landCells, holderKeys, nodes, unitId: child.id, states })));
  }
  const root = chain[rootIndex];
  const domain = resolveZoneDomain(root, children, { insideSplit: rootIndex > 0 });
  let cells = listStateCells(landCells, holderKeys, chain[0].stateId, states);
  let members = collectDomainRoots(topNodesOf(nodes, chain[0].stateId), children).get(domain) ?? [];
  for (const node of chain.slice(rootIndex)) {
    cells = splitAmong(grid, children, cells, members).get(node.id) ?? [];
    if (!cells.length) return [];
    members = children.get(node.id) ?? [];
  }
  return cells;
}

export { buildStateZones, isAirZoneNode, isZoneFormation, resolveResponsibilityZone, resolveZoneDomain };
