import { all, run } from '../config/database.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { isEliteLevel, normalizeEliteLevel } from '../../../shared/weapons/unitElitePolicy.js';
import { weaponPointsSql } from '../../../shared/weapons/weaponPoints.js';
import { listCapacityGroupRows } from './simulationArmyCapacityRepository.js';
import { listLockedGroupIds } from './simulationBattleEngagementQueries.js';
import { findDescendantUnitGroupIds } from './simulationArmyStructureDistributionRepository.js';
import { swapStacks } from './simulationArmyReserveUpgradeRepository.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { ensureArmyGroupInSimulation, ensureArmyInSimulation, ensureSimulationExists } from './simulationArmyStructureShared.js';

// Elitnost jedinice (REQ-SW-489): jedinica mijenja svoje najslabije naoruzanje (poen po komadu) za jace iste
// kategorije iz manje elitnih jedinica iste vojske i iste zone; slabije ide njima. Komadi u prelazu se ne diraju.
const POINTS_EPSILON = 1e-6;
const POINTS = weaponPointsSql();

async function findWeakestStack(groupId, category) {
  const [row] = await all(
    `SELECT *, ${POINTS} AS unit_points FROM simulation_army_weapon_stacks
     WHERE group_id = ? AND category = ? AND transit_kind IS NULL AND quantity > 0 ORDER BY ${POINTS} ASC, id ASC LIMIT 1;`,
    [groupId, category]
  );
  return row ?? null;
}

async function findStrongestDonorStack(donorIds, category) {
  if (donorIds.length === 0) return null;
  const [row] = await all(
    `SELECT *, ${POINTS} AS unit_points FROM simulation_army_weapon_stacks
     WHERE group_id IN (${donorIds.map(() => '?').join(', ')}) AND category = ? AND transit_kind IS NULL AND quantity > 0
     ORDER BY ${POINTS} DESC, id ASC LIMIT 1;`,
    [...donorIds, category]
  );
  return row ?? null;
}

async function listUnitCategories(unitId) {
  const rows = await all('SELECT DISTINCT category FROM simulation_army_weapon_stacks WHERE group_id = ? AND transit_kind IS NULL AND quantity > 0;', [unitId]);
  return rows.map((row) => row.category);
}

// Donori: jedinice vojske nizeg nivoa elitnosti u istoj zoni, bez prelaza zone i van aktivne bitke.
function resolveDonorIds(rows, zones, target, lockedIds) {
  const targetZone = resolveGroupZone(zones, target.id);
  return rows.filter((row) => {
    if (row.group_type !== 'unit' || Number(row.is_default) === 1 || lockedIds.has(Number(row.id))) return false;
    const zone = resolveGroupZone(zones, row.id);
    return zone.zone === targetZone.zone && !zone.phase && normalizeEliteLevel(row.elite_level) < normalizeEliteLevel(target.elite_level);
  }).map((row) => Number(row.id));
}

async function pullIntoUnit(simulationId, armyId, target, donorIds) {
  let swapped = 0;
  for (const category of await listUnitCategories(target.id)) {
    for (;;) {
      const weakest = await findWeakestStack(target.id, category);
      const best = await findStrongestDonorStack(donorIds, category);
      if (!weakest || !best || Number(best.unit_points) <= Number(weakest.unit_points) + POINTS_EPSILON) break;
      const quantity = Math.min(Number(weakest.quantity), Number(best.quantity));
      await swapStacks(simulationId, armyId, weakest, best, quantity);
      swapped += quantity;
    }
  }
  return swapped;
}

// groupId === null: cijela vojska (sve jedinice van Rezerve), inace jedinica ili holding sa podstablom.
async function resolveTargetUnitIds(simulationId, armyId, rows, groupId) {
  if (groupId === null) return rows.filter((entry) => entry.group_type === 'unit' && Number(entry.is_default) !== 1).map((entry) => Number(entry.id));
  const row = rows.find((entry) => Number(entry.id) === Number(groupId));
  if (!row) throw new Error('Grupa nije pronadjena u izabranoj vojsci.');
  if (Number(row.is_default) === 1) throw new Error('Rezerva nema elitnost.');
  return row.group_type === 'holding' ? findDescendantUnitGroupIds(simulationId, armyId, Number(row.id)) : [Number(row.id)];
}

async function pullFromLessEliteUnits(simulationId, armyId, groupId) {
  const rows = await listCapacityGroupRows(simulationId, armyId);
  const zones = resolveGroupZones(rows);
  const unitIds = await resolveTargetUnitIds(simulationId, armyId, rows, groupId);
  const lockedIds = await listLockedGroupIds(rows.map((entry) => Number(entry.id)));
  const targets = rows
    .filter((entry) => unitIds.includes(Number(entry.id)) && !lockedIds.has(Number(entry.id)))
    .filter((entry) => { const zone = resolveGroupZone(zones, entry.id); return zone.zone !== 'reserve' && !zone.phase; })
    .sort((left, right) => normalizeEliteLevel(right.elite_level) - normalizeEliteLevel(left.elite_level));
  let swapped = 0;
  for (const target of targets) {
    swapped += await pullIntoUnit(simulationId, Number(armyId), target, resolveDonorIds(rows, zones, target, lockedIds));
  }
  return swapped;
}

// groupId === null: kompletno presortiranje cijele vojske po elitnosti (najelitnije jedinice prve uzimaju najbolje).
async function runElitePull(simulationId, armyId, groupId) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await run('BEGIN TRANSACTION;');
  try {
    await pullFromLessEliteUnits(simulationId, armyId, groupId);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
  return findSimulationArmyStructureById(simulationId, armyId);
}

// Dugme "Uzmi jace iz manje elitnih" (jedinica ili holding).
function pullSimulationArmyGroupFromLessElite(simulationId, armyId, groupId) {
  return runElitePull(simulationId, armyId, groupId);
}

// Dugme "Presortiraj cijelu vojsku po elitnosti" (REQ-SW-489).
function resortSimulationArmyByElite(simulationId, armyId) {
  return runElitePull(simulationId, armyId, null);
}

async function setSimulationArmyGroupEliteLevel(simulationId, armyId, groupId, eliteLevel, { present = true } = {}) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  if (groupRow.group_type !== 'unit' || Number(groupRow.is_default) === 1) throw new Error('Elitnost se postavlja samo jedinici van Rezerve.');
  if (!isEliteLevel(eliteLevel)) throw new Error('Elitnost mora biti nivo od 1 do 4.');
  await run('UPDATE simulation_army_groups SET elite_level = ? WHERE id = ?;', [Number(eliteLevel), Number(groupId)]);
  return present ? findSimulationArmyStructureById(simulationId, armyId) : null;
}

export { pullFromLessEliteUnits, pullSimulationArmyGroupFromLessElite, resortSimulationArmyByElite, setSimulationArmyGroupEliteLevel };
