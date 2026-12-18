import { all, run } from '../config/database.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { countTypes, planConsolidationForScope, planConsolidationForUnit } from '../models/armyWeaponConsolidationPolicy.js';
import { listCapacityGroupRows } from './simulationArmyCapacityRepository.js';
import { listLockedGroupIds } from './simulationBattleEngagementQueries.js';
import { findDescendantUnitGroupIds } from './simulationArmyStructureDistributionRepository.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { ensureArmyInSimulation, ensureSimulationExists } from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { reduceSourceWeaponStack } from './simulationArmyWeaponRelocation.js';

// Grupisanje naoruzanja po tipu (REQ-SW-895): komadi iste kategorije mijenjaju mjesta medju jedinicama iste zone
// tako da svaka jedinica ima sto manje razlicitih tipova. Kolicina po jedinici i kategoriji se ne mijenja
// (popunjenost formacije ostaje ista); komadi u prelazu i jedinice u aktivnoj bici se ne diraju.

async function listMovableStacks(simulationId, armyId, unitIds) {
  if (unitIds.length === 0) return [];
  return all(
    `SELECT * FROM simulation_army_weapon_stacks
     WHERE simulation_id = ? AND army_id = ? AND transit_kind IS NULL AND quantity > 0
       AND group_id IN (${unitIds.map(() => '?').join(', ')}) ORDER BY id;`,
    [simulationId, armyId, ...unitIds]
  );
}

async function resolveEligibleUnits(simulationId, armyId) {
  const rows = await listCapacityGroupRows(simulationId, armyId);
  const zones = resolveGroupZones(rows);
  const locked = await listLockedGroupIds(rows.map((row) => Number(row.id)));
  const eligible = new Map();
  for (const row of rows) {
    if (row.group_type !== 'unit' || Number(row.is_default) === 1 || locked.has(Number(row.id))) continue;
    const zone = resolveGroupZone(zones, row.id);
    if (!zone.phase) eligible.set(Number(row.id), zone.zone);
  }
  return { rows, eligible };
}

async function resolveScope(simulationId, armyId, groupId, { rows, eligible }) {
  if (groupId === null || groupId === undefined) return { scopeIds: [...eligible.keys()], targetId: null };
  const row = rows.find((entry) => Number(entry.id) === Number(groupId));
  if (!row) throw new Error('Grupa nije pronadjena u izabranoj vojsci.');
  if (Number(row.is_default) === 1) throw new Error('Rezerva se ne grupise po tipu naoruzanja.');
  if (row.group_type === 'holding') {
    const unitIds = await findDescendantUnitGroupIds(simulationId, armyId, Number(row.id));
    return { scopeIds: unitIds.filter((id) => eligible.has(Number(id))), targetId: null };
  }
  if (!eligible.has(Number(row.id))) throw new Error('Jedinica je u prelazu ili u aktivnoj bici, naoruzanje se ne moze premjestati.');
  return { scopeIds: [Number(row.id)], targetId: Number(row.id) };
}

// Redovi iste kategorije i zone pretvoreni u matricu jedinica -> (tip -> kolicina).
function buildMatrices(stacks, unitIds, zoneOfUnit) {
  const matrices = new Map();
  const signatures = new Map();
  for (const stack of stacks) {
    const signature = resolveStackMergeSignature(stack);
    const key = JSON.stringify(signature);
    const matrixKey = `${zoneOfUnit.get(Number(stack.group_id))}|${stack.category}`;
    if (!signatures.has(key)) {
      signatures.set(key, { signature, name: signature.name, points: resolveWeaponUnitPoints(signature) });
    }
    if (!matrices.has(matrixKey)) {
      const zone = zoneOfUnit.get(Number(stack.group_id));
      matrices.set(matrixKey, { units: new Map(unitIds.filter((id) => zoneOfUnit.get(id) === zone).map((id) => [id, new Map()])) });
    }
    const unitTypes = matrices.get(matrixKey).units.get(Number(stack.group_id));
    if (unitTypes) unitTypes.set(key, (unitTypes.get(key) ?? 0) + Number(stack.quantity));
  }
  return { matrices, signatures };
}

function diffAgainst(before, after) {
  const changes = [];
  for (const unit of after) {
    const current = before.find((entry) => entry.id === unit.id).types;
    for (const key of new Set([...current.keys(), ...unit.types.keys()])) {
      const delta = (unit.types.get(key) ?? 0) - (current.get(key) ?? 0);
      if (delta !== 0) changes.push({ unitId: unit.id, key, delta });
    }
  }
  return changes;
}

async function removePieces(stacks, unitId, key, quantity) {
  let left = quantity;
  for (const stack of stacks.filter((entry) => Number(entry.group_id) === unitId && JSON.stringify(resolveStackMergeSignature(entry)) === key)) {
    if (left <= 0) break;
    const take = Math.min(left, Number(stack.quantity));
    await reduceSourceWeaponStack(stack, take);
    left -= take;
  }
}

async function applyChanges(simulationId, armyId, stacks, signatures, changes) {
  for (const change of changes.filter((entry) => entry.delta < 0)) {
    await removePieces(stacks, change.unitId, change.key, -change.delta);
  }
  for (const change of changes.filter((entry) => entry.delta > 0)) {
    await upsertWeaponStackInGroup(simulationId, armyId, change.unitId, signatures.get(change.key).signature, change.delta, { capacity: 'skip' });
  }
}

async function consolidateWeaponTypes(simulationId, armyId, groupId = null) {
  const context = await resolveEligibleUnits(simulationId, armyId);
  const { scopeIds, targetId } = await resolveScope(simulationId, armyId, groupId, context);
  const targetZone = targetId === null ? null : context.eligible.get(targetId);
  // Jedinica uzima komade od svih jedinica svoje zone; holding i vojska samo medju svojim jedinicama.
  const unitIds = targetId === null ? scopeIds : [...context.eligible].filter(([, zone]) => zone === targetZone).map(([id]) => id);
  const stacks = await listMovableStacks(simulationId, armyId, unitIds);
  const { matrices, signatures } = buildMatrices(stacks, unitIds, context.eligible);
  const summary = { typesBefore: 0, typesAfter: 0, movedPieces: 0 };
  const scopeSet = new Set(scopeIds);
  const eliteOf = new Map(context.rows.map((row) => [Number(row.id), Number(row.elite_level) || 1]));
  for (const { units } of matrices.values()) {
    const before = [...units].map(([id, types]) => ({ id, types }));
    const after = targetId === null ? planConsolidationForScope(before, new Map([...signatures]), eliteOf)
      : planConsolidationForUnit(targetId, before, new Map([...signatures]));
    const changes = diffAgainst(before, after);
    await applyChanges(simulationId, armyId, stacks, signatures, changes);
    const inScope = (list) => list.filter((unit) => scopeSet.has(unit.id));
    summary.typesBefore += countTypes(inScope(before));
    summary.typesAfter += countTypes(inScope(after));
    summary.movedPieces += changes.filter((entry) => entry.delta > 0).reduce((sum, entry) => sum + entry.delta, 0);
  }
  return summary;
}

// Dugme "Grupisi naoruzanje po tipu": groupId = jedinica ili holding; bez groupId cijela vojska.
async function consolidateSimulationArmyWeapons(simulationId, armyId, groupId = null) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  let summary;
  await run('BEGIN TRANSACTION;');
  try {
    summary = await consolidateWeaponTypes(simulationId, Number(armyId), groupId);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
  return { army: await findSimulationArmyStructureById(simulationId, armyId), summary };
}

export { consolidateSimulationArmyWeapons, consolidateWeaponTypes };
