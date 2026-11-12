import { all } from '../config/database.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { resolveUnitCapacity } from '../../../shared/weapons/unitFormationPolicy.js';
import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';

// Formacijska tablica (REQ-SW-318): maksimum vazi za jedinice van zone Rezerve i broji i naoruzanje u prelazu.
// Mjesto za sve osim pusaka zavisi od naoruzanih vojnika, min(ljudi, puske u grupi) (REQ-SW-345).
const CAPACITY_EXCEEDED_MARKER = 'preko formacijske tablice';

async function listCapacityGroupRows(simulationId, armyId) {
  return all(
    `SELECT id, name, parent_group_id, group_type, is_default, formation_status, formation_ready_turn, unit_type, personnel
     FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ?;`,
    [simulationId, armyId]
  );
}

// counts: komadi grupe po kategoriji (countGroupWeapons); puske odredjuju broj naoruzanih vojnika.
function resolveRowCapacity(row, zones, counts) {
  if (!row || row.group_type !== 'unit') return null;
  if (resolveGroupZone(zones, row.id).zone === ARMY_ZONE.RESERVE) return null;
  return resolveUnitCapacity(row.unit_type, row.personnel, counts?.get('small_arms') ?? 0);
}

async function resolveGroupCapacity(simulationId, armyId, groupId) {
  const rows = await listCapacityGroupRows(simulationId, armyId);
  const row = rows.find((entry) => Number(entry.id) === Number(groupId));
  const counts = await countGroupWeapons(groupId);
  return { row, counts, capacity: resolveRowCapacity(row, resolveGroupZones(rows), counts) };
}

async function countGroupWeapons(groupId) {
  const rows = await all(
    'SELECT category, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ? GROUP BY category;',
    [groupId]
  );
  return new Map(rows.map((row) => [row.category, Number(row.quantity ?? 0)]));
}

// Slobodno mjesto za kategoriju; Infinity kada grupa nema ogranicenje.
async function resolveFreeCapacity(simulationId, armyId, groupId, category) {
  const { capacity, counts } = await resolveGroupCapacity(simulationId, armyId, groupId);
  if (!capacity) return Infinity;
  return Math.max(0, (capacity[category] ?? 0) - (counts.get(category) ?? 0));
}

async function findArmyReserveGroupId(simulationId, armyId) {
  const [row] = await all(
    'SELECT id FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND is_default = 1 ORDER BY id LIMIT 1;',
    [simulationId, armyId]
  );
  return row ? Number(row.id) : null;
}

function capacityExceededError(groupName, category, free) {
  const label = armyCategoryLabelByValue[category] ?? category;
  const error = new Error(`Jedinica ${groupName ?? ''} nema mjesta: ${label} ${CAPACITY_EXCEEDED_MARKER} (slobodno ${free}).`);
  error.code = 'unit_capacity_exceeded';
  error.statusCode = 409;
  return error;
}

// Ravnomjerna raspodjela po jedinicama holdinga do slobodnog mjesta svake jedinice; ostatak vraca kao overflow.
async function planCapacityAwareDistribution(simulationId, armyId, unitGroupIds, category, totalQuantity) {
  const free = [];
  for (const groupId of unitGroupIds) {
    free.push({ groupId: Number(groupId), room: await resolveFreeCapacity(simulationId, armyId, groupId, category), quantity: 0 });
  }
  let remaining = Number(totalQuantity);
  let open = free.filter((entry) => entry.room > 0);
  while (remaining > 0 && open.length > 0) {
    const share = Math.max(1, Math.floor(remaining / open.length));
    for (const entry of open) {
      const take = Math.min(share, entry.room - entry.quantity, remaining);
      entry.quantity += take;
      remaining -= take;
      if (remaining === 0) break;
    }
    open = open.filter((entry) => entry.room - entry.quantity > 0);
  }
  return { plan: free.filter((entry) => entry.quantity > 0).map(({ groupId, quantity }) => ({ groupId, quantity })), overflow: remaining };
}

export {
  CAPACITY_EXCEEDED_MARKER,
  capacityExceededError,
  countGroupWeapons,
  findArmyReserveGroupId,
  listCapacityGroupRows,
  planCapacityAwareDistribution,
  resolveFreeCapacity,
  resolveGroupCapacity,
  resolveRowCapacity
};
