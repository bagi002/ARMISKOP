import { all, run } from '../config/database.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { weaponPointsSql } from '../../../shared/weapons/weaponPoints.js';
import {
  countGroupWeapons,
  findArmyReserveGroupId,
  listCapacityGroupRows,
  resolveRowCapacity
} from './simulationArmyCapacityRepository.js';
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

async function moveQuantityToReserve(simulationId, stack, reserveGroupId, quantity, transitSource) {
  const signature = { ...resolveStackMergeSignature(stack), transitKind: null, transitReadyTurn: null, transitSource };
  if (quantity >= Number(stack.quantity)) await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
  else await run('UPDATE simulation_army_weapon_stacks SET quantity = quantity - ? WHERE id = ?;', [quantity, stack.id]);
  await insertOrMergeWeaponStack(simulationId, Number(stack.army_id), reserveGroupId, signature, quantity);
}

async function sendGroupExcessToReserve(simulationId, armyId, groupId) {
  const rows = await listCapacityGroupRows(simulationId, armyId);
  const zones = resolveGroupZones(rows);
  const row = rows.find((entry) => Number(entry.id) === Number(groupId));
  const counts = await countGroupWeapons(groupId);
  const capacity = resolveRowCapacity(row, zones, counts);
  if (!capacity) return 0;
  const reserveGroupId = await findArmyReserveGroupId(simulationId, armyId);
  if (!reserveGroupId) return 0;

  const zone = resolveGroupZone(zones, groupId);
  const transitSource = { zone: { ...zone, phase: null }, currentTurn: await findSimulationTurnNumber(simulationId) };
  let moved = 0;
  for (const [category, count] of counts) {
    let excess = count - (capacity[category] ?? 0);
    for (const stack of excess > 0 ? await listGroupStacksWeakestFirst(groupId, category) : []) {
      if (excess <= 0) break;
      const take = Math.min(excess, Number(stack.quantity));
      await moveQuantityToReserve(simulationId, stack, reserveGroupId, take, transitSource);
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

export { sendExcessAfterRiflesLeft, sendGroupExcessToReserve, sendSimulationExcessToReserve };
