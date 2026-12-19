import { cellCenterX, cellCenterY } from './hexGrid.js';
import { partitionCells } from './zoneGrowth.js';
import { holderKeySet } from './zoneTerritory.js';

// Zona odgovornosti formacija (REQ-SW-1246): rekurzivna particija od vrha. Najvise jedinice jedne
// drzave dijele sve celije koje ta drzava drzi; svaka formacija dijeli svoju zonu medju direktnom
// djecom. Polozaj jedinice je njena celija, a formacije teziste celija njenih jedinica na mapi;
// snaga je broj vojnika (ili ljudi). Dijete bez polozaja ne dobija zonu.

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

function resolveStrength(node) {
  const soldiers = Number(node.soldiers) || 0;
  return soldiers > 0 ? soldiers : Number(node.personnel) || 0;
}

function splitAmong(grid, children, parentCells, members) {
  const sources = members.map((node) => ({ id: node.id, weight: resolveStrength(node), ...resolvePosition(grid, children, node) }));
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

// Sve zone jedne drzave: Map id -> celije (za svaki cvor drzave).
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
  descend(listStateCells(landCells, holderKeys, stateId, states), topNodesOf(nodes, stateId));
  return zones;
}

// Zona jednog cvora: dijeli se samo duz lanca od vrha do njega (isti rezultat kao buildStateZones).
function resolveResponsibilityZone({ grid, landCells, holderKeys, nodes, unitId, states = [] }) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const target = byId.get(unitId);
  if (!target) return [];
  const chain = [];
  for (let node = target; node; node = byId.get(node.parentId)) chain.unshift(node);
  const children = childrenIndex(nodes);
  let cells = listStateCells(landCells, holderKeys, chain[0].stateId, states);
  let members = topNodesOf(nodes, chain[0].stateId);
  for (const node of chain) {
    cells = splitAmong(grid, children, cells, members).get(node.id) ?? [];
    if (!cells.length) return [];
    members = children.get(node.id) ?? [];
  }
  return cells;
}

export { buildStateZones, resolveResponsibilityZone };
