import { all, run } from '../config/database.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { weaponPointsSql } from '../../../shared/weapons/weaponPoints.js';
import {
  countGroupWeapons,
  findArmyReserveGroupId,
  listCapacityGroupRows,
  resolveRowCapacity
} from './simulationArmyCapacityRepository.js';
import { loadDeploymentPayers } from './alliedDeployment/alliedDeploymentRepository.js';
import { findSimulationTurnNumber } from './simulationArmyReserveRepository.js';
import { insertOrMergeWeaponStack, resolveStackMergeSignature } from './simulationArmyStructureWriteHelpers.js';

// Visak preko formacijske tablice (REQ-SW-318) ide u Rezervu vojske uz prelaz u rezervu, najslabije prvo.
// Naoruzanje koje je vec u prelazu dobija novi prelaz prema Rezervi. Kad padne broj naoruzanih vojnika
// (manje pusaka ili ljudi), visak ostalog naoruzanja odmah ide u Rezervu (REQ-SW-345).
async function listGroupStacksWeakestFirst(groupId, category) {
  return all(
    `SELECT * FROM simulation_army_weapon_stacks WHERE group_id = ? AND category = ?
     ORDER BY ${weaponPointsSql()} ASC, id ASC;`,
    [groupId, category]
  );
}

// Visak jedinice poslate savezniku ide kuci, u Rezervu vojske posiljaoca (REQ-SW-938).
async function findExcessReserve(simulationId, armyId, groupId) {
  const homeArmyId = (await loadDeploymentPayers(simulationId)).get(Number(groupId))?.armyId ?? Number(armyId);
  const reserveGroupId = await findArmyReserveGroupId(simulationId, homeArmyId);
  return reserveGroupId ? { armyId: homeArmyId, groupId: reserveGroupId } : null;
}

async function moveQuantityToReserve(simulationId, stack, reserve, quantity, transitSource) {
  const signature = { ...resolveStackMergeSignature(stack), transitKind: null, transitReadyTurn: null, transitSource };
  if (quantity >= Number(stack.quantity)) await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
  else await run('UPDATE simulation_army_weapon_stacks SET quantity = quantity - ? WHERE id = ?;', [quantity, stack.id]);
  await insertOrMergeWeaponStack(simulationId, reserve.armyId, reserve.groupId, signature, quantity);
}

async function sendGroupExcessToReserve(simulationId, armyId, groupId) {
  const rows = await listCapacityGroupRows(simulationId, armyId);
  const zones = resolveGroupZones(rows);
  const row = rows.find((entry) => Number(entry.id) === Number(groupId));
  const counts = await countGroupWeapons(groupId);
  const capacity = resolveRowCapacity(row, zones, counts);
  if (!capacity) return 0;
  const reserve = await findExcessReserve(simulationId, armyId, groupId);
  if (!reserve) return 0;

  const zone = resolveGroupZone(zones, groupId);
  const transitSource = { zone: { ...zone, phase: null }, currentTurn: await findSimulationTurnNumber(simulationId) };
  let moved = 0;
  for (const [category, count] of counts) {
    let excess = count - (capacity[category] ?? 0);
    for (const stack of excess > 0 ? await listGroupStacksWeakestFirst(groupId, category) : []) {
      if (excess <= 0) break;
      const take = Math.min(excess, Number(stack.quantity));
      await moveQuantityToReserve(simulationId, stack, reserve, take, transitSource);
      excess -= take;
      moved += take;
    }
  }
  return moved;
}

// Poziva se kad puske napuste jedinicu (premjestanje, prodaja, povlacenje iz upotrebe).
async function sendExcessAfterRiflesLeft(simulationId, stack) {
  if (stack?.category !== 'small_arms' || stack.group_id === null || stack.group_id === undefined) return 0;
  return sendGroupExcessToReserve(simulationId, Number(stack.army_id), Number(stack.group_id));
}

// Kraj poteza i mirovne klauzule: provjera svih jedinica simulacije.
async function sendSimulationExcessToReserve(simulationId) {
  const units = await all("SELECT id, army_id FROM simulation_army_groups WHERE simulation_id = ? AND group_type = 'unit';", [simulationId]);
  let moved = 0;
  for (const unit of units) moved += await sendGroupExcessToReserve(simulationId, Number(unit.army_id), Number(unit.id));
  return moved;
}

// Cijelo naoružanje jedinice u Rezervu (REQ-SW-1532); prelaz u rezervu važi kao i za višak.
async function moveGroupToReserve(simulationId, armyId, groupId) {
  const reserve = await findExcessReserve(simulationId, armyId, groupId);
  if (!reserve) throw new Error('Vojska nema grupu Rezerva.');
  const zone = resolveGroupZone(resolveGroupZones(await listCapacityGroupRows(simulationId, armyId)), groupId);
  const transitSource = { zone: { ...zone, phase: null }, currentTurn: await findSimulationTurnNumber(simulationId) };
  const stacks = await all('SELECT * FROM simulation_army_weapon_stacks WHERE group_id = ? ORDER BY id ASC;', [groupId]);
  for (const stack of stacks) await moveQuantityToReserve(simulationId, stack, reserve, Number(stack.quantity), transitSource);
}

export { moveGroupToReserve, sendExcessAfterRiflesLeft, sendGroupExcessToReserve, sendSimulationExcessToReserve };
