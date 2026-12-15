import { distanceKm, nearestBy } from './generalGeometry.js';
import { firstPost, reachableComponents } from './generalPeaceDistricts.js';

// RV i PVO u miru (Issue #260, REQ-SW-817): bataljoni PVO (jedinice vida RV i PVO koje nisu vezane za baze)
// imaju svoj raspored, nezavisan od KoV i vojnih okruga: prvi u prijestonici, svaki sledeci u gradu
// najdaljem od vec pokrivenih, pa cijela teritorija dobija PVO pokrivanje. Avijacija ide rebase-om (REQ-SW-535).

function groupOf(world) {
  return new Map((world.armyGroups ?? []).map((group) => [group.id, group]));
}

// Vid jedinice ('ground' | 'air' | 'navy' | null) po lancu nadredjenih grupa.
function branchKindOf(world, groupId, groups = groupOf(world)) {
  let current = groups.get(groupId);
  while (current && !current.isBranch) current = groups.get(current.parentId);
  return current?.branchKind ?? null;
}

function isAirDefenseUnit(world, unit, groups = groupOf(world)) {
  return !unit.baseBound && branchKindOf(world, unit.id, groups) === 'air';
}

// Blokovi po jedinici (toUnitBlocks) dijele se na KoV i PVO.
function splitAirDefenseBlocks(world, blocks) {
  const groups = groupOf(world);
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const airDefense = blocks.filter((block) => block.kind === 'ground' && block.unitIds.every((id) => {
    const unit = units.get(id);
    return unit && isAirDefenseUnit(world, unit, groups);
  }));
  return { ground: blocks.filter((block) => !airDefense.includes(block)), airDefense };
}

// Gradovi po redu pokrivanja: prvi grad, pa uvijek najdalji od vec izabranih; visak opet ispocetka.
function coverageOrder(world, posts) {
  const order = [firstPost(world, posts)];
  while (order.length < posts.length) {
    const gap = (post) => Math.min(...order.map((chosen) => distanceKm(world, post.center, chosen.center)));
    order.push(posts.filter((post) => !order.includes(post)).sort((left, right) => gap(right) - gap(left) || left.cityId - right.cityId)[0]);
  }
  return order;
}

// Zadrzava postojeci garnizon PVO ako je grad i dalje na redu pokrivanja; ostale salje najblizim praznim gradovima.
function planAirDefenseDeployment(world, sectors, blocks) {
  if (!blocks.length || !sectors.length) return { assignments: [], covered: 0, unassigned: blocks.length };
  const components = reachableComponents(world, sectors);
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const assignments = [];
  for (const component of new Set(sectors.map(({ center }) => components.get(center)))) {
    if (component === undefined) continue;
    const posts = sectors.filter(({ center }) => components.get(center) === component);
    const pending = blocks.filter(({ cell }) => components.get(Number(cell)) === component);
    if (!pending.length) continue;
    const order = coverageOrder(world, posts);
    const targets = Array.from({ length: pending.length }, (_, index) => order[index % order.length]);
    for (const block of [...pending]) {
      const cityId = Number(units.get(block.unitIds[0])?.order?.target?.cityId);
      const index = targets.findIndex((post) => post.cityId === cityId);
      if (index < 0 || units.get(block.unitIds[0])?.order?.issuedBy !== 'general') continue;
      assignments.push({ block, sector: targets.splice(index, 1)[0] });
      pending.splice(pending.indexOf(block), 1);
    }
    for (const post of targets) {
      if (!pending.length) break;
      const { item: block } = nearestBy(world, post.center, pending);
      pending.splice(pending.indexOf(block), 1);
      assignments.push({ block, sector: post });
    }
  }
  const covered = new Set(assignments.map(({ sector }) => sector.cityId)).size;
  return { assignments, covered, unassigned: blocks.length - assignments.length };
}

export { branchKindOf, isAirDefenseUnit, planAirDefenseDeployment, splitAirDefenseBlocks };
