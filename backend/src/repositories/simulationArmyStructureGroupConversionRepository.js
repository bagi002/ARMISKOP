import { run } from '../config/database.js';
import { createChildUnitGroup, findGroupMapCell } from './simulationArmyStructureGroupConversionHelpers.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { resolveHoldingUnitType } from '../../../shared/weapons/unitFormationPolicy.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyGroupRows,
  listArmyWeaponStackRows
} from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { transferEngagementToHoldingUnits } from './simulationBattleEngagementConversionRepository.js';
import { resolveTargetStaffing } from './simulationArmyGroupStaffingRepository.js';
import { changeStatePersonnel, findArmyStateId } from './simulationArmyPersonnelRepository.js';
import { findSimulationTurnNumber } from './simulationArmyReserveRepository.js';
import { findArmyReserveGroupId } from './simulationArmyCapacityRepository.js';
import { applyArmyGroupNaming, ensureArmyDepthAllowed } from './simulationArmyGroupNamingRepository.js';
import { ensureNotBranchConversion } from '../models/armyBranchRules.js';

async function inTransaction(work) {
  await run('BEGIN TRANSACTION;');
  try {
    await work();
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

// Raspodjela ne smije preci kolicinu steka; nerasporedjeni ostatak ide u Rezervu (REQ-SW-342).
function resolveStackDistribution(groupStackRows, units) {
  const stackRowsById = new Map(groupStackRows.map((stackRow) => [Number(stackRow.id), stackRow]));
  const assignedByStackId = new Map();

  units.forEach((unit, unitIndex) => {
    for (const allocation of unit.stacks) {
      if (!stackRowsById.has(allocation.stackId)) {
        throw new Error(`Raspodela jedinice #${unitIndex + 1} sadrzi naoruzanje koje ne pripada ovoj jedinici.`);
      }
      assignedByStackId.set(allocation.stackId, (assignedByStackId.get(allocation.stackId) ?? 0) + allocation.quantity);
    }
  });

  const reserveAllocations = [];
  for (const stackRow of groupStackRows) {
    const assignedQuantity = assignedByStackId.get(Number(stackRow.id)) ?? 0;
    if (assignedQuantity > Number(stackRow.quantity)) {
      throw new Error(
        `Naoruzanje "${stackRow.name}" je rasporedjeno preko kolicine (rasporedjeno ${assignedQuantity} od ${stackRow.quantity}).`
      );
    }
    const remainder = Number(stackRow.quantity) - assignedQuantity;
    if (remainder > 0) reserveAllocations.push({ stackId: Number(stackRow.id), quantity: remainder });
  }

  return { stackRowsById, reserveAllocations };
}

// Ljudi izvorne jedinice se dijele novim jedinicama (REQ-SW-317, REQ-SW-514): zbir ne smije biti manji od
// izvornog, visak se regrutuje; bez novih jedinica se ljudi demobilisu.
function resolveSplitStaffing(groupRow, units, zone) {
  const staffed = units.map((unit) => ({ ...unit, ...resolveTargetStaffing({ unitType: groupRow.unit_type, personnel: 0 }, unit, zone) }));
  const total = staffed.reduce((sum, unit) => sum + unit.personnel, 0);
  const source = Number(groupRow.personnel ?? 0);
  if (staffed.length > 0 && total < source) {
    throw new Error(`Zbir ljudi novih jedinica (${total}) ne smije biti manji od broja ljudi jedinice (${source}).`);
  }
  return { units: staffed, recruits: staffed.length > 0 ? total - source : 0 };
}

async function convertUnitToHoldingGroup(simulationId, armyId, groupRow, payload) {
  const stackRows = await listArmyWeaponStackRows(simulationId, armyId);
  const groupStackRows = stackRows.filter((stackRow) => Number(stackRow.group_id) === Number(groupRow.id));
  if (groupStackRows.length > 0 && payload.units.length === 0) {
    throw new Error('Jedinica sa naoruzanjem se moze pretvoriti u holding grupu samo uz bar jednu novu jedinicu za raspodelu.');
  }
  const { stackRowsById, reserveAllocations } = resolveStackDistribution(groupStackRows, payload.units);
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  ensureArmyDepthAllowed(groupRows, [
    ...groupRows.map((row) => (Number(row.id) === Number(groupRow.id) ? { ...row, group_type: 'holding' } : row)),
    ...payload.units.map((_unit, index) => ({ id: -1 - index, parent_group_id: groupRow.id, group_type: 'unit', is_default: 0 }))
  ]);
  const zone = resolveGroupZone(resolveGroupZones(groupRows), groupRow.id);
  const { units, recruits } = resolveSplitStaffing(groupRow, payload.units, zone);
  const reserveGroupId = reserveAllocations.length > 0 ? await findArmyReserveGroupId(simulationId, armyId) : null;
  if (reserveAllocations.length > 0 && (!reserveGroupId || units.length === 0)) {
    throw new Error('Naoruzanje mora biti u celosti rasporedjeno: vojska nema Rezervu ili nema novih jedinica.');
  }
  const transitSource = { zone: { ...zone, phase: null }, currentTurn: await findSimulationTurnNumber(simulationId) };
  const mapCell = await findGroupMapCell([Number(groupRow.id)]);

  await inTransaction(async () => {
    if (units.length === 0) await changeStatePersonnel(simulationId, await findArmyStateId(simulationId, armyId), -Number(groupRow.personnel ?? 0));
    if (recruits > 0) await changeStatePersonnel(simulationId, await findArmyStateId(simulationId, armyId), recruits);
    await run(
      "UPDATE simulation_army_groups SET group_type = 'holding', unit_type = NULL, personnel = 0, auto_refill = 0 WHERE simulation_id = ? AND army_id = ? AND id = ?;",
      [simulationId, armyId, groupRow.id]
    );
    await run('DELETE FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND army_id = ? AND group_id = ?;', [simulationId, armyId, groupRow.id]);
    const createdUnits = [];
    for (const unit of units) {
      createdUnits.push({ id: await createChildUnitGroup(simulationId, armyId, Number(groupRow.id), unit, mapCell), name: unit.name, stacks: unit.stacks });
    }
    // Nazivi po sablonu prije naoruzanja, da poruka o tablici imenuje jedinicu.
    await applyArmyGroupNaming(simulationId, armyId);
    // Puske prve, jer naoruzani vojnici odredjuju mjesto za ostalo naoruzanje (REQ-SW-345).
    const riflesFirst = (allocation) => (stackRowsById.get(allocation.stackId)?.category === 'small_arms' ? 0 : 1);
    for (const unit of createdUnits) {
      for (const allocation of [...unit.stacks].sort((left, right) => riflesFirst(left) - riflesFirst(right))) {
        const stackSignature = resolveStackMergeSignature(stackRowsById.get(allocation.stackId));
        await upsertWeaponStackInGroup(simulationId, armyId, unit.id, stackSignature, allocation.quantity);
      }
    }
    for (const allocation of reserveAllocations) {
      const stackSignature = { ...resolveStackMergeSignature(stackRowsById.get(allocation.stackId)), transitSource };
      await upsertWeaponStackInGroup(simulationId, armyId, reserveGroupId, stackSignature, allocation.quantity, { capacity: 'skip' });
    }
    const namedRows = await listArmyGroupRows(simulationId, armyId);
    const nameById = new Map(namedRows.map((row) => [Number(row.id), row.name]));
    await transferEngagementToHoldingUnits(Number(groupRow.id), createdUnits.map((unit) => ({ ...unit, name: nameById.get(unit.id) ?? unit.name })));
  });

  return findSimulationArmyStructureById(simulationId, armyId);
}

// Holding u jedinicu: ljudi su zbir podjedinica (prazan holding dobija podrazumijevanu velicinu), visak naoruzanja u Rezervu.
async function convertHoldingToUnitGroup(simulationId, armyId, groupRow, payload) {
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const descendantGroupIds = resolveDescendantGroupIds(groupRows, Number(groupRow.id));
  const descendants = groupRows.filter((row) => descendantGroupIds.has(Number(row.id)));
  const absorbedPersonnel = descendants.reduce((sum, row) => sum + Number(row.personnel ?? 0), 0);
  const derivedType = resolveHoldingUnitType(descendants.map((row) => ({ unitType: row.unit_type, personnel: row.personnel })));
  const zone = resolveGroupZone(resolveGroupZones(groupRows), groupRow.id);
  const staffing = resolveTargetStaffing(
    { unitType: payload.unitType ?? (derivedType === 'mixed' ? null : derivedType) ?? 'infantry', personnel: absorbedPersonnel },
    payload,
    zone
  );
  const stackRows = await listArmyWeaponStackRows(simulationId, armyId);
  const absorbedStackRows = stackRows.filter((stackRow) => descendantGroupIds.has(Number(stackRow.group_id)));
  const transitSource = { zone: { ...zone, phase: null }, currentTurn: await findSimulationTurnNumber(simulationId) };
  const mapCell = await findGroupMapCell([...descendantGroupIds].map(Number));

  await inTransaction(async () => {
    await changeStatePersonnel(simulationId, await findArmyStateId(simulationId, armyId), staffing.personnel - absorbedPersonnel);
    for (const descendantGroupId of descendantGroupIds) {
      await run('DELETE FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND army_id = ? AND group_id = ?;', [simulationId, armyId, descendantGroupId]);
    }
    for (const descendantGroupId of descendantGroupIds) {
      await run('DELETE FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND id = ?;', [simulationId, armyId, descendantGroupId]);
    }
    await run(
      "UPDATE simulation_army_groups SET group_type = 'unit', unit_type = ?, personnel = ?, map_cell = ? WHERE simulation_id = ? AND army_id = ? AND id = ?;",
      [staffing.unitType, staffing.personnel, mapCell, simulationId, armyId, groupRow.id]
    );
    for (const stackRow of absorbedStackRows) {
      const stackSignature = { ...resolveStackMergeSignature(stackRow), transitSource };
      await upsertWeaponStackInGroup(simulationId, armyId, Number(groupRow.id), stackSignature, Number(stackRow.quantity), { capacity: 'overflow' });
    }
    await applyArmyGroupNaming(simulationId, armyId);
  });

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function convertSimulationArmyGroupType(simulationId, armyId, groupId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);

  if (groupRow.group_type === payload.targetType) {
    throw new Error('Izabrani cvor je vec trazenog tipa.');
  }
  if (Number(groupRow.is_default) === 1) {
    throw new Error('Grupa "Rezerva" ne moze promijeniti tip.');
  }

  if (payload.targetType === 'holding') {
    return convertUnitToHoldingGroup(simulationId, armyId, groupRow, payload);
  }

  ensureNotBranchConversion(groupRow);
  return convertHoldingToUnitGroup(simulationId, armyId, groupRow, payload);
}

export { convertSimulationArmyGroupType };
