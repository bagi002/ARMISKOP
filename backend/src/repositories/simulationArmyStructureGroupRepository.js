import { all, run } from '../config/database.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyGroupRows
} from './simulationArmyStructureShared.js';

function buildDescendantGroupIds(groupsById, groupId, descendants = new Set()) {
  const group = groupsById.get(groupId);

  if (!group) {
    return descendants;
  }

  for (const child of groupsById.values()) {
    if (Number(child.parent_group_id) !== Number(group.id)) {
      continue;
    }

    if (descendants.has(child.id)) {
      continue;
    }

    descendants.add(child.id);
    buildDescendantGroupIds(groupsById, child.id, descendants);
  }

  return descendants;
}

async function ensureValidParentGroup(simulationId, armyId, groupId, parentGroupId) {
  if (parentGroupId === null) {
    return;
  }

  if (groupId !== null && Number(parentGroupId) === Number(groupId)) {
    throw new Error('Nadredjena grupa ne moze biti ista kao grupa koja se menja.');
  }

  const parentGroup = await ensureArmyGroupInSimulation(simulationId, armyId, parentGroupId);

  if (parentGroup.group_type !== 'holding') {
    throw new Error('Nadredjena grupa mora biti tipa holding.');
  }

  if (groupId === null) {
    return;
  }

  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const groupsById = new Map(groupRows.map((row) => [Number(row.id), row]));
  const descendantIds = buildDescendantGroupIds(groupsById, Number(groupId));

  if (descendantIds.has(Number(parentGroupId))) {
    throw new Error('Nije dozvoljeno ciklicno grupisanje.');
  }
}

async function ensureGroupCanBeDeleted(simulationId, armyId, groupRow) {
  if (Boolean(Number(groupRow.is_default ?? 0))) {
    throw new Error('Default grupa "Rezerva" ne moze biti obrisana.');
  }

  const [childCountRow] = await all(
    `
      SELECT COUNT(*) AS child_count
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id = ? AND parent_group_id = ?;
    `,
    [simulationId, armyId, groupRow.id]
  );

  const childCount = Number(childCountRow?.child_count ?? 0);

  if (groupRow.group_type === 'holding' && childCount > 0) {
    throw new Error('Holding grupa koja ima podgrupe/jedinice ne moze biti obrisana.');
  }

  const [stackCountRow] = await all(
    `
      SELECT COUNT(*) AS stack_count
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ? AND army_id = ? AND group_id = ?;
    `,
    [simulationId, armyId, groupRow.id]
  );

  const stackCount = Number(stackCountRow?.stack_count ?? 0);

  if (groupRow.group_type === 'unit' && stackCount > 0) {
    throw new Error('Jedinica koja ima naoruzanje ne moze biti obrisana.');
  }

  if (groupRow.group_type === 'holding' && stackCount > 0) {
    throw new Error('Holding grupa koja ima direktno naoruzanje ne moze biti obrisana.');
  }
}

async function createSimulationArmyGroup(simulationId, armyId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await ensureValidParentGroup(simulationId, armyId, null, payload.parentGroupId);

  await run(
    `
      INSERT INTO simulation_army_groups (
        simulation_id,
        army_id,
        parent_group_id,
        group_type,
        name,
        is_default
      )
      VALUES (?, ?, ?, ?, ?, 0);
    `,
    [simulationId, armyId, payload.parentGroupId, payload.type, payload.name]
  );

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function updateSimulationArmyGroup(simulationId, armyId, groupId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  await ensureValidParentGroup(simulationId, armyId, groupId, payload.parentGroupId);

  await run(
    `
      UPDATE simulation_army_groups
      SET name = ?, parent_group_id = ?
      WHERE simulation_id = ? AND army_id = ? AND id = ?;
    `,
    [payload.name, payload.parentGroupId, simulationId, armyId, groupId]
  );

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function deleteSimulationArmyGroup(simulationId, armyId, groupId) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  await ensureGroupCanBeDeleted(simulationId, armyId, groupRow);

  await run(
    `
      DELETE FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id = ? AND id = ?;
    `,
    [simulationId, armyId, groupId]
  );

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { createSimulationArmyGroup, deleteSimulationArmyGroup, updateSimulationArmyGroup };
