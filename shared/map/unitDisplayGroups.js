// Grupisanje jedinica po nivou dubine (REQ-SW-340, REQ-SW-493). nodes: [{ id, parentId, level, x?, y? }];
// pozicije imaju samo jedinice na mapi. Jedinica se crta kao najblizi nadredjeni sa nivoom >= minLevel,
// u tezistu svih njegovih jedinica na mapi, bez obzira na njihovu medjusobnu udaljenost.
import { resolveFormationAnchor } from './unitDisplayAnchor.js';

const DETACH_KM = 30;

function hasPosition(node) {
  return Number.isFinite(node.x) && Number.isFinite(node.y);
}

function centroidOf(members) {
  const sum = members.reduce((acc, node) => ({ x: acc.x + node.x, y: acc.y + node.y }), { x: 0, y: 0 });
  return { x: sum.x / members.length, y: sum.y / members.length };
}

// Bez nadredjenog dovoljnog nivoa jedinica se crta kao najvisa formacija iznad nje (npr. brigada bez
// divizije na nivou Kontinent), a samostalna jedinica kao ona sama. Nadredjeni viseg nivoa od trazenog
// ne upija jedinicu (npr. bataljon direktno pod divizijom na nivou Brigade ostaje bataljon, REQ-SW-490).
function resolveDisplayOwner(node, byId, minLevel) {
  let current = node;
  let top = node;
  while (current) {
    const level = Number(current.level);
    if (level >= minLevel) return current === node || level === minLevel ? current : top;
    top = current;
    current = current.parentId === null || current.parentId === undefined ? null : byId.get(String(current.parentId));
  }
  return top;
}

// territory (neobavezno): { grid, ownerByCell } - simbol formacije ostaje na teritoriji njene drzave (REQ-SW-924).
function groupUnitsForDisplay(nodes, minLevel, territory = null) {
  const byId = new Map(nodes.map((node) => [String(node.id), node]));
  const membersByOwner = new Map();
  for (const node of nodes) {
    if (!hasPosition(node)) continue;
    const owner = resolveDisplayOwner(node, byId, minLevel);
    const key = String(owner.id);
    if (!membersByOwner.has(key)) membersByOwner.set(key, { owner, members: [] });
    membersByOwner.get(key).members.push(node);
  }

  return [...membersByOwner].map(([key, { owner, members }]) => {
    const isGroup = String(owner.id) !== String(members[0].id) || members.length > 1;
    const center = isGroup ? resolveFormationAnchor(centroidOf(members), members, owner.stateId, territory) : centroidOf(members);
    return {
      key: `group-${key}`,
      nodeId: owner.id,
      x: center.x,
      y: center.y,
      memberIds: members.map((node) => node.id),
      count: members.length,
      isGroup
    };
  });
}

export { DETACH_KM, groupUnitsForDisplay };
