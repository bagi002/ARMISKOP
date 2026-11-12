import { resolveHoldingUnitType } from './unitFormationPolicy.js';

// Stablo vojske za sablon naziva (REQ-SW-326, REQ-SW-328). Cvor: { id, parentId, type, unitType,
// personnel, isDefault, branchKind, ordinal }. Grupa "Rezerva" (isDefault) i vidovi vojske (branchKind,
// REQ-SW-470) su izuzeti iz nivoa i brojanja; djeca vida su na vrhu stabla.
const MAX_ARMY_DEPTH = 4;

function buildHierarchy(nodes) {
  const named = nodes.filter((node) => !node.isDefault && !node.branchKind);
  const byId = new Map(named.map((node) => [String(node.id), node]));
  const children = new Map();
  const roots = [];
  for (const node of named) {
    const parentKey = node.parentId === null || node.parentId === undefined ? null : String(node.parentId);
    if (parentKey === null || !byId.has(parentKey)) {
      roots.push(node);
      continue;
    }
    if (!children.has(parentKey)) children.set(parentKey, []);
    children.get(parentKey).push(node);
  }
  return { byId, children, roots, childrenOf: (node) => children.get(String(node.id)) ?? [] };
}

// Broj nivoa ispod cvora: jedinica 0, holding najmanje 1 (najduza grana).
function resolveHeights(hierarchy) {
  const heights = new Map();
  const visit = (node) => {
    const key = String(node.id);
    if (heights.has(key)) return heights.get(key);
    const kids = hierarchy.childrenOf(node);
    const height = node.type === 'holding' ? Math.max(1, ...kids.map((kid) => visit(kid) + 1)) : 0;
    heights.set(key, height);
    return height;
  };
  hierarchy.roots.forEach(visit);
  return heights;
}

function resolveDepths(hierarchy) {
  const depths = new Map();
  const walk = (node, depth) => {
    depths.set(String(node.id), depth);
    hierarchy.childrenOf(node).forEach((kid) => walk(kid, depth + 1));
  };
  hierarchy.roots.forEach((root) => walk(root, 1));
  return depths;
}

function collectUnits(hierarchy, node) {
  if (node.type !== 'holding') return [node];
  return hierarchy.childrenOf(node).flatMap((kid) => collectUnits(hierarchy, kid));
}

function resolveEffectiveType(hierarchy, node) {
  if (node.type !== 'holding') return Number(node.personnel ?? 0) > 0 ? node.unitType ?? null : null;
  return resolveHoldingUnitType(collectUnits(hierarchy, node));
}

// Cvorovi cija grana prelazi 4 nivoa ispod vojske.
function findDepthViolations(nodes) {
  const hierarchy = buildHierarchy(nodes);
  const heights = resolveHeights(hierarchy);
  const depths = resolveDepths(hierarchy);
  return new Set([...hierarchy.byId.keys()].filter((key) => depths.get(key) + heights.get(key) > MAX_ARMY_DEPTH));
}

function hasNewDepthViolation(beforeNodes, afterNodes) {
  const before = findDepthViolations(beforeNodes);
  return [...findDepthViolations(afterNodes)].some((key) => !before.has(key));
}

// Moze li se ispod holdinga dodati nova jedinica bez petog nivoa.
function canAddChildUnder(nodes, parentId) {
  return !hasNewDepthViolation(nodes, [...nodes, { id: '__new__', parentId, type: 'unit', isDefault: false }]);
}

export {
  MAX_ARMY_DEPTH,
  buildHierarchy,
  canAddChildUnder,
  collectUnits,
  findDepthViolations,
  hasNewDepthViolation,
  resolveDepths,
  resolveEffectiveType,
  resolveHeights
};
