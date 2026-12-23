import { all, run } from '../config/database.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { weaponPointsSql } from '../../../shared/weapons/weaponPoints.js';
import { findArmyReserveGroupId, listCapacityGroupRows, resolveGroupCapacity } from './simulationArmyCapacityRepository.js';
import { findDescendantUnitGroupIds } from './simulationArmyStructureDistributionRepository.js';
import { reduceSourceWeaponStack } from './simulationArmyWeaponRelocation.js';
import { buildReserveTransitSource } from './simulationArmyReserveRepository.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { ensureArmyInSimulation, ensureSimulationExists } from './simulationArmyStructureShared.js';

// Modernizacija iz Rezerve (REQ-SW-478): jedinica mijenja svoje najslabije naoruzanje (poen po komadu) za
// jace iste kategorije iz Rezerve; slabije ide u Rezervu. Komadi u prelazu se ne diraju.
const POINTS_EPSILON = 1e-6;
const POINTS = weaponPointsSql();

async function findStack(groupId, category, order) {
  const [row] = await all(
    `SELECT *, ${POINTS} AS unit_points FROM simulation_army_weapon_stacks
     WHERE group_id = ? AND category = ? AND transit_kind IS NULL AND quantity > 0
     ORDER BY ${POINTS} ${order}, id ASC LIMIT 1;`,
    [groupId, category]
  );
  return row ?? null;
}

async function listUnitCategories(unitId) {
  const rows = await all('SELECT DISTINCT category FROM simulation_army_weapon_stacks WHERE group_id = ? AND transit_kind IS NULL AND quantity > 0;', [unitId]);
  return rows.map((row) => row.category);
}

async function signatureOf(simulationId, stack) {
  return { ...resolveStackMergeSignature(stack), transitSource: await buildReserveTransitSource(simulationId, stack) };
}

// Zamjena komad za komad: oba izvora se smanje prije upisa, pa jedinica ne prelazi formacijsku tablicu,
// a broj pusaka se ne mijenja (ostalo naoruzanje ne ispada kao visak).
async function swapStacks(simulationId, armyId, weakest, best, quantity) {
  const weakSignature = await signatureOf(simulationId, weakest);
  const bestSignature = await signatureOf(simulationId, best);
  await reduceSourceWeaponStack(weakest, quantity);
  await reduceSourceWeaponStack(best, quantity);
  await upsertWeaponStackInGroup(simulationId, armyId, Number(weakest.group_id), bestSignature, quantity);
  await upsertWeaponStackInGroup(simulationId, armyId, Number(best.group_id), weakSignature, quantity);
}

// Jedinica preko tablice ne može primiti komad te kategorije (REQ-SW-1435): preskače se, da zbog nje ne padne zamjena cijele grupe.
async function isOverCapacity(simulationId, armyId, unitId, category) {
  const { capacity, counts } = await resolveGroupCapacity(simulationId, armyId, unitId);
  return Boolean(capacity) && (counts.get(category) ?? 0) > (capacity[category] ?? 0);
}

async function upgradeCategory(simulationId, armyId, unitId, reserveGroupId, category) {
  if (await isOverCapacity(simulationId, armyId, unitId, category)) return 0;
  let swapped = 0;
  for (;;) {
    const weakest = await findStack(unitId, category, 'ASC');
    const best = await findStack(reserveGroupId, category, 'DESC');
    if (!weakest || !best || Number(best.unit_points) <= Number(weakest.unit_points) + POINTS_EPSILON) return swapped;
    const quantity = Math.min(Number(weakest.quantity), Number(best.quantity));
    await swapStacks(simulationId, armyId, weakest, best, quantity);
    swapped += quantity;
  }
}

// Zadata kategorija mijenja samo nju (REQ-SW-1435).
async function upgradeGroupFromReserve(simulationId, armyId, groupId, onlyCategory = null) {
  const rows = await listCapacityGroupRows(simulationId, armyId);
  const zones = resolveGroupZones(rows);
  const row = rows.find((entry) => Number(entry.id) === Number(groupId));
  if (!row) throw new Error('Grupa nije pronadjena u izabranoj vojsci.');
  if (Number(row.is_default) === 1) throw new Error('Rezerva se ne modernizuje sama sobom.');
  const reserveGroupId = await findArmyReserveGroupId(simulationId, armyId);
  if (!reserveGroupId) return 0;
  const unitIds = row.group_type === 'holding' ? await findDescendantUnitGroupIds(simulationId, armyId, Number(row.id)) : [Number(row.id)];
  let swapped = 0;
  for (const unitId of unitIds) {
    const zone = resolveGroupZone(zones, unitId);
    if (zone.zone === 'reserve' || zone.phase) continue;
    for (const category of await listUnitCategories(unitId)) {
      if (onlyCategory && category !== onlyCategory) continue;
      swapped += await upgradeCategory(simulationId, Number(armyId), Number(unitId), Number(reserveGroupId), category);
    }
  }
  return swapped;
}

// Dugme "Modernizuj iz Rezerve" (jedinica ili holding).
async function upgradeSimulationArmyGroupFromReserve(simulationId, armyId, groupId, category = null) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await run('BEGIN TRANSACTION;');
  try {
    await upgradeGroupFromReserve(simulationId, armyId, groupId, category);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
  return findSimulationArmyStructureById(simulationId, armyId);
}

export { swapStacks, upgradeGroupFromReserve, upgradeSimulationArmyGroupFromReserve };
