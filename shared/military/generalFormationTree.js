import { isAirDefenseUnit } from './generalPeaceAirDefense.js';
import { peaceAnchor } from './generalHierarchyTree.js';

// Stablo kopnenih formacija za teritorijalni raspored (Issue #690). Vid vojske i Rezerva
// nisu cvorovi; list je brigada (holding cija su djeca jedinice) ili jedinica bez brigade.

function groupMap(world) {
  return new Map((world.armyGroups ?? []).map((group) => [group.id, group]));
}

function visibleParentId(groups, groupId) {
  let current = groups.get(groupId);
  while (current) {
    const parent = groups.get(current.parentId);
    if (!parent || parent.isDefault) return null;
    if (!parent.isBranch) return parent.id;
    current = parent;
  }
  return null;
}

function isGroundArmyUnit(world, unit) {
  return unit && !unit.baseBound && unit.cell !== null && unit.cell !== undefined
    && unit.zone !== 'reserve' && !isAirDefenseUnit(world, unit);
}

function isFormationHolding(group) {
  return group && group.type === 'holding' && !group.isDefault && !group.isBranch;
}

// Najniza kopnena formacija iznad jedinice; null kada je jedinica samostalna.
function leafFormationId(world, unit, groups = groupMap(world)) {
  let parentId = unit.parentId ?? groups.get(unit.id)?.parentId ?? null;
  while (parentId !== null && parentId !== undefined) {
    const parent = groups.get(parentId);
    if (!parent || parent.isDefault) return null;
    if (isFormationHolding(parent)) return parent.id;
    parentId = parent.parentId;
  }
  return null;
}

function unitAnchor(unit) {
  const cell = peaceAnchor(unit);
  return cell === null || cell === undefined ? null : Number(cell);
}

// Cvorovi kopnenih formacija i samostalnih jedinica jedne vojske.
function buildGroundFormationTree(world) {
  const groups = groupMap(world);
  const units = (world.armyUnits ?? []).filter((unit) => isGroundArmyUnit(world, unit));
  const nodes = new Map();
  groups.forEach((group) => {
    if (!isFormationHolding(group)) return;
    nodes.set(group.id, {
      id: group.id, parentId: visibleParentId(groups, group.id), type: 'holding',
      children: [], units: [], cells: [], strength: 0
    });
  });
  const loose = [];
  units.forEach((unit) => {
    const leafId = leafFormationId(world, unit, groups);
    const anchor = unitAnchor(unit);
    if (leafId === null || !nodes.has(leafId)) {
      loose.push(unit);
      return;
    }
    const leaf = nodes.get(leafId);
    leaf.units.push(unit);
    if (anchor !== null) leaf.cells.push(anchor);
    leaf.strength += Number(unit.strength) || Number(unit.personnel) || 1;
  });
  nodes.forEach((node) => {
    if (node.parentId !== null && nodes.has(node.parentId)) nodes.get(node.parentId).children.push(node);
  });
  const collect = (node) => {
    node.children.forEach((child) => {
      collect(child);
      node.units.push(...child.units);
      node.cells.push(...child.cells);
      node.strength += child.strength;
    });
  };
  const roots = [...nodes.values()].filter((node) => node.parentId === null || !nodes.has(node.parentId));
  roots.forEach(collect);
  const formations = [...nodes.values()].filter((node) => node.units.length);
  return { nodes, roots: roots.filter((node) => node.units.length), formations, loose, units };
}

export { buildGroundFormationTree, isGroundArmyUnit, leafFormationId, unitAnchor, visibleParentId };
