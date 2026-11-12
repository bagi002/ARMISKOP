import { MAP_KM_PER_UNIT } from './constants.js';

// Grupisanje jedinica po nivou zuma (REQ-SW-340). nodes: [{ id, parentId, level, x?, y? }]; pozicije
// imaju samo jedinice na mapi. Jedinica se crta kao najblizi nadredjeni sa nivoom >= minLevel, u
// tezistu njegovih jedinica; jedinica dalje od detachKm od tezista crta se posebno.
const DETACH_KM = 30;

function hasPosition(node) {
  return Number.isFinite(node.x) && Number.isFinite(node.y);
}

function centroidOf(members) {
  const sum = members.reduce((acc, node) => ({ x: acc.x + node.x, y: acc.y + node.y }), { x: 0, y: 0 });
  return { x: sum.x / members.length, y: sum.y / members.length };
}

// Bez nadredjenog dovoljnog nivoa jedinica se crta kao najvisa formacija iznad nje (npr. brigada bez
// divizije na nivou Kontinent), a samostalna jedinica kao ona sama.
function resolveDisplayOwner(node, byId, minLevel) {
  let current = node;
  let top = node;
  while (current) {
    if (Number(current.level) >= minLevel) return current;
    top = current;
    current = current.parentId === null || current.parentId === undefined ? null : byId.get(String(current.parentId));
  }
  return top;
}

function groupUnitsForDisplay(nodes, minLevel, { detachKm = DETACH_KM, kmPerUnit = MAP_KM_PER_UNIT } = {}) {
  const byId = new Map(nodes.map((node) => [String(node.id), node]));
  const membersByOwner = new Map();
  for (const node of nodes) {
    if (!hasPosition(node)) continue;
    const owner = resolveDisplayOwner(node, byId, minLevel);
    const key = String(owner.id);
    if (!membersByOwner.has(key)) membersByOwner.set(key, { owner, members: [] });
    membersByOwner.get(key).members.push(node);
  }

  const maxDistance = detachKm / kmPerUnit;
  const entries = [];
  for (const [key, { owner, members }] of membersByOwner) {
    const center = centroidOf(members);
    const near = members.filter((node) => Math.hypot(node.x - center.x, node.y - center.y) <= maxDistance);
    const detached = members.filter((node) => !near.includes(node));
    const kept = near.length > 0 ? near : members;
    const keptCenter = centroidOf(kept);
    const isGroup = String(owner.id) !== String(kept[0].id) || kept.length > 1;
    entries.push({
      key: `group-${key}`,
      nodeId: owner.id,
      x: keptCenter.x,
      y: keptCenter.y,
      memberIds: kept.map((node) => node.id),
      count: kept.length,
      isGroup
    });
    if (near.length === 0) continue;
    for (const node of detached) {
      entries.push({ key: `unit-${node.id}`, nodeId: node.id, x: node.x, y: node.y, memberIds: [node.id], count: 1, isGroup: false });
    }
  }
  return entries;
}

export { DETACH_KM, groupUnitsForDisplay };
