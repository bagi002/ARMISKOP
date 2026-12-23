import { resolveUnitBranch } from '../../../shared/weapons/armyBranchPolicy.js';

// Prikaz jednog vida vojske na mapi (REQ-SW-1418). Vid zavisi od tipa jedinice, a ne od formacije u kojoj je:
// PVO bataljon u kopnenoj brigadi je RV i PVO.
const MAP_BRANCHES = Object.freeze([
  { key: 'all', label: 'Sve', title: 'Prikaži jedinice oba vida' },
  { key: 'ground', label: 'KoV', title: 'Prikaži samo kopnene jedinice' },
  { key: 'air', label: 'RV i PVO', title: 'Prikaži samo avijaciju, helikoptere i PVO' }
]);

function normalizeMapBranch(value) {
  return MAP_BRANCHES.some((branch) => branch.key === value) ? value : 'all';
}

// Formacija ostaje na mapi kad ima bar jednu jedinicu izabranog vida, na bilo kom nivou ispod sebe.
function filterNodesByBranch(nodes, branch) {
  if (normalizeMapBranch(branch) === 'all') return nodes;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const shown = new Set();
  nodes.forEach((node) => {
    if (node.type !== 'unit' || resolveUnitBranch(node.unitType) !== branch) return;
    for (let entry = node; entry && !shown.has(entry.id); entry = byId.get(entry.parentId)) shown.add(entry.id);
  });
  return nodes.filter((node) => shown.has(node.id));
}

// Koliko jedinica ispod formacije nije prikazano. Bez filtera je uvijek nula.
function countHiddenUnits(allNodes, shownNodes, rootIds) {
  if (allNodes === shownNodes) return 0;
  const shown = new Set(shownNodes.map((node) => node.id));
  const childrenOf = groupByParent(allNodes);
  const hidden = new Set();
  const visit = (id) => (childrenOf.get(id) ?? []).forEach((child) => {
    if (child.type === 'unit' && !shown.has(child.id)) hidden.add(child.id);
    visit(child.id);
  });
  rootIds.forEach(visit);
  return hidden.size;
}

function groupByParent(nodes) {
  const childrenOf = new Map();
  nodes.forEach((node) => {
    if (node.parentId === null || node.parentId === undefined) return;
    if (!childrenOf.has(node.parentId)) childrenOf.set(node.parentId, []);
    childrenOf.get(node.parentId).push(node);
  });
  return childrenOf;
}

// Naređenje formaciji važi samo za ono što se vidi: formacija sa skrivenim jedinicama se zamijeni svojim prikazanim dijelovima.
function splitToShownRoots(allNodes, shownNodes, roots) {
  if (allNodes === shownNodes) return roots;
  const childrenOf = groupByParent(shownNodes);
  const split = (node) => (countHiddenUnits(allNodes, shownNodes, [node.id]) ? (childrenOf.get(node.id) ?? []).flatMap(split) : [node]);
  return roots.flatMap(split);
}

function describeHiddenUnits(count) {
  if (!count) return '';
  const [ones, tens] = [count % 10, count % 100];
  let text = 'jedinica drugog vida je skriveno';
  if (ones === 1 && tens !== 11) text = 'jedinica drugog vida je skrivena';
  else if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) text = 'jedinice drugog vida su skrivene';
  return `${count} ${text}. Naređenje dobijaju samo prikazane jedinice.`;
}

export { MAP_BRANCHES, countHiddenUnits, describeHiddenUnits, filterNodesByBranch, normalizeMapBranch, splitToShownRoots };
