import { all, run } from '../config/database.js';
import { presentChangedArmy } from './simulationArmyViewScope.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyGroupRows
} from './simulationArmyStructureShared.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { applyGroupReserveTransition } from './simulationArmyReserveRepository.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { applyUnitStaffingUpdate, demobilizeGroupPersonnel, recruitForNewUnit } from './simulationArmyGroupStaffingRepository.js';
import { applyArmyGroupNaming, ensureArmyDepthAllowed, resolveNameIsAuto } from './simulationArmyGroupNamingRepository.js';
import { DEFAULT_ELITE_LEVEL, normalizeEliteLevel } from '../../../shared/weapons/unitElitePolicy.js';
import { ensureBranchPlacement, resolveBranchName } from '../models/armyBranchRules.js';

async function inTransaction(work) {
  await run('BEGIN TRANSACTION;');
  try {
    const result = await work();
    await run('COMMIT;');
    return result;
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function resolveNewGroupZone(simulationId, armyId, parentGroupId) {
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  return resolveGroupZone(resolveGroupZones([...groupRows, { id: 0, parent_group_id: parentGroupId, is_default: 0 }]), 0);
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
  const descendantIds = resolveDescendantGroupIds(groupRows, Number(groupId));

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

// transactional: false kada pozivalac vec drzi transakciju (izvrsilac odluke, REQ-SW-831).
async function createSimulationArmyGroup(simulationId, armyId, payload, { transactional = true, present = true } = {}) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await ensureValidParentGroup(simulationId, armyId, null, payload.parentGroupId);
  const branchKind = payload.branchKind ?? null;
  ensureBranchPlacement(branchKind, payload.type, payload.parentGroupId);
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  ensureArmyDepthAllowed(groupRows, [...groupRows, { id: 0, parent_group_id: payload.parentGroupId, group_type: payload.type, is_default: 0, branch_kind: branchKind }]);

  const zone = await resolveNewGroupZone(simulationId, armyId, payload.parentGroupId);
  const nameIsAuto = !branchKind && (payload.nameIsAuto === true || !payload.name);
  const name = branchKind ? resolveBranchName(branchKind, payload.name) : payload.name ?? '';

  const write = transactional ? inTransaction : (work) => work();
  await write(async () => {
    const staffing = payload.type === 'unit'
      ? await recruitForNewUnit(simulationId, armyId, payload, zone)
      : { unitType: null, personnel: 0, autoRefill: 0 };
    await run(
      `INSERT INTO simulation_army_groups (
        simulation_id, army_id, parent_group_id, group_type, name, is_default, unit_type, personnel, auto_refill, name_is_auto, branch_kind, elite_level
      ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?);`,
      [simulationId, armyId, payload.parentGroupId, payload.type, name, staffing.unitType, staffing.personnel, staffing.autoRefill, nameIsAuto ? 1 : 0, branchKind, payload.type === 'unit' ? normalizeEliteLevel(payload.eliteLevel) : DEFAULT_ELITE_LEVEL]
    );
    await applyArmyGroupNaming(simulationId, armyId);
  });

  return present ? presentChangedArmy(simulationId, armyId) : null;
}

// Vise jedinica po istom sablonu u jednoj transakciji (REQ-SW-890); greska poništava sve.
async function createSimulationArmyGroupsBulk(simulationId, armyId, payloads) {
  await run('BEGIN TRANSACTION;');
  try {
    for (const payload of payloads) {
      await createSimulationArmyGroup(simulationId, armyId, payload, { transactional: false, present: false });
    }
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return presentChangedArmy(simulationId, armyId);
}

async function updateSimulationArmyGroup(simulationId, armyId, groupId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  await ensureValidParentGroup(simulationId, armyId, groupId, payload.parentGroupId);
  const branchKind = payload.branchKind === undefined ? groupRow.branch_kind ?? null : payload.branchKind;
  if (branchKind && Number(groupRow.is_default) === 1) throw new Error('Grupa "Rezerva" ne moze biti vid vojske.');
  ensureBranchPlacement(branchKind, groupRow.group_type, payload.parentGroupId);
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const wasZone = resolveGroupZone(resolveGroupZones(groupRows), groupId);
  const movedRows = groupRows.map((row) => (Number(row.id) === Number(groupId) ? { ...row, parent_group_id: payload.parentGroupId, branch_kind: branchKind } : row));
  const isZone = resolveGroupZone(resolveGroupZones(movedRows), groupId);
  ensureArmyDepthAllowed(groupRows, movedRows);
  const nameIsAuto = !branchKind && resolveNameIsAuto(groupRow, payload);
  const name = branchKind ? resolveBranchName(branchKind, payload.name || groupRow.name) : payload.name || groupRow.name;
  const subtreeIds = [Number(groupId), ...resolveDescendantGroupIds(groupRows, Number(groupId))];

  await run('BEGIN TRANSACTION;');
  try {
    await run(
      `
        UPDATE simulation_army_groups
        SET name = ?, name_is_auto = ?,
          name_ordinal = CASE WHEN COALESCE(parent_group_id, -1) = COALESCE(?, -1) THEN name_ordinal ELSE NULL END,
          parent_group_id = ?, branch_kind = ?
        WHERE simulation_id = ? AND army_id = ? AND id = ?;
      `,
      // Nova nadredjena: redni broj se racuna iznova (najmanji slobodan, #258), da ne ostane "210. brigada".
      [name, nameIsAuto ? 1 : 0, payload.parentGroupId, payload.parentGroupId, branchKind, simulationId, armyId, groupId]
    );
    await applyGroupReserveTransition(simulationId, subtreeIds, wasZone, isZone);
    await applyUnitStaffingUpdate(simulationId, armyId, groupRow, payload, isZone);
    await applyArmyGroupNaming(simulationId, armyId);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return presentChangedArmy(simulationId, armyId);
}

async function deleteSimulationArmyGroup(simulationId, armyId, groupId) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  await ensureGroupCanBeDeleted(simulationId, armyId, groupRow);

  await inTransaction(async () => {
    await demobilizeGroupPersonnel(simulationId, armyId, [groupRow]);
    await run('DELETE FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND id = ?;', [simulationId, armyId, groupId]);
    await applyArmyGroupNaming(simulationId, armyId);
  });

  return presentChangedArmy(simulationId, armyId);
}

export { createSimulationArmyGroup, createSimulationArmyGroupsBulk, deleteSimulationArmyGroup, updateSimulationArmyGroup };
