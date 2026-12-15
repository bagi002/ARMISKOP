import { distanceKm } from './generalGeometry.js';

// Stablo vojske za rast hijerarhije (REQ-SW-517). Nivo cvora: jedinica 0, brigada (puk) 1, divizija 2,
// armija (korpus) 3; vid vojske i "Rezerva" nisu nivoi. Cvor: { id, parentId, type, unitType, branchKind,
// formationStatus, children, level, units, cells, zoneClass, movable, statusHeld, baseBound }.
// Promjena strukture ne dira naredjenja, pa je blokira samo bitka i faza ulaska/izlaska iz rezervnog sastava.
const MANEUVER_TYPES = new Set(['infantry', 'motorized', 'mechanized', 'armored', 'special']);
const BASE_BOUND_TYPES = new Set(['aviation', 'helicopter']);

function isManeuver(unitType) {
  return MANEUVER_TYPES.has(unitType);
}

function annotate(node, heldAbove) {
  node.statusHeld = heldAbove || Boolean(node.formationStatus);
  if (node.type !== 'holding') {
    node.level = 0;
    node.units = [node];
  } else {
    node.children.forEach((child) => annotate(child, node.statusHeld));
    node.level = Math.max(1, ...node.children.map((child) => child.level + 1));
    node.units = node.children.flatMap((child) => child.units);
  }
  node.cells = node.units.map((unit) => unit.cell).filter((cell) => cell !== null && cell !== undefined);
  const zones = new Set(node.units.map((unit) => unit.zone));
  node.zoneClass = zones.size === 1 ? [...zones][0] : zones.size === 0 ? 'empty' : 'mixed';
  node.movable = node.units.length > 0 && node.units.every((unit) => unit.free);
  node.baseBound = node.units.length > 0 && node.units.every((unit) => BASE_BOUND_TYPES.has(unit.unitType));
}

// U miru (Issue #232) jedinica se grupise po svom garnizonu: polozaj je cilj generalovog garnizona,
// a jedinica bez ikakvog naredjenja (tek regrutovana, jos nerasporedjena) ceka raspored prije grupisanja
// kada general u miru rasporedjuje garnizone (world.peaceGarrisons); inace bi brigada nastala u prijestonici
// i odmah se rasformirala kada bataljoni odu u razlicite gradove.
function peaceAnchor(unit) {
  const order = unit?.order;
  if (order?.issuedBy === 'general' && order.type === 'garrison' && Number.isFinite(Number(order.target?.cell))) {
    return Number(order.target.cell);
  }
  return unit?.cell ?? null;
}

function buildArmyTree(army, world, { atPeace = false } = {}) {
  const mapUnitById = new Map((world.armyUnits ?? []).map((unit) => [unit.id, unit]));
  const nodes = new Map();
  (army.groups ?? []).filter((group) => !group.isDefault).forEach((group) => {
    const mapUnit = mapUnitById.get(group.id);
    const cell = atPeace && mapUnit ? peaceAnchor(mapUnit) : mapUnit?.cell ?? group.cell ?? null;
    nodes.set(group.id, {
      ...group, children: [], cell: cell ?? group.cell ?? null,
      unplaced: atPeace && world.peaceGarrisons === true && group.type === 'unit' && Boolean(mapUnit) && !mapUnit.order && !mapUnit.baseBound,
      free: group.type === 'unit' && group.zone !== 'reserve' && !group.phase && !group.engagedBattleId
    });
  });
  nodes.forEach((node) => nodes.get(node.parentId)?.children.push(node));
  const branches = [...nodes.values()].filter((node) => node.branchKind);
  branches.forEach((branch) => branch.children.forEach((child) => annotate(child, Boolean(branch.formationStatus))));
  return { nodes, branches };
}

function descendantsOf(node) {
  return node.children.flatMap((child) => [child, ...descendantsOf(child)]);
}

// Cvor ulazi u formaciju u rezervnom sastavu samo iz iste zone, da mu se spremnost ne promijeni premjestanjem.
function canJoin(node, target) {
  return !target.statusHeld || target.zoneClass === node.zoneClass;
}

// Najmanja udaljenost izmedju jedinica dva cvora; avijacija vezana za baze nema ogranicenje udaljenosti.
function nodeDistance(world, left, right) {
  if (left.baseBound && right.baseBound) return 0;
  let best = Infinity;
  left.cells.forEach((from) => right.cells.forEach((to) => {
    best = Math.min(best, distanceKm(world, from, to));
  }));
  return best;
}

export { BASE_BOUND_TYPES, MANEUVER_TYPES, buildArmyTree, canJoin, descendantsOf, isManeuver, nodeDistance, peaceAnchor };
