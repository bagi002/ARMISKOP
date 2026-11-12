import { all } from '../config/database.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { resolveUnitCapacity } from '../../../shared/weapons/unitFormationPolicy.js';
import { sumReserveSoldierNeeds } from '../../../shared/military/generalReserveNeeds.js';

// Formacijski manjak (REQ-SW-321): po vojsci zbir nedostajuceg naoruzanja jedinica van Rezerve, umanjen za
// zalihu u zoni Rezerve; firme ga vide kao nezadovoljenu traznju kategorije. Puske dobijaju i vojnike koje
// trazi tesko naoruzanje iz Rezerve (bez njih se ne mogu formirati jedinice).
async function loadFormationGapsByCategory(simulationId) {
  const groups = await all(
    `SELECT id, army_id, parent_group_id, group_type, is_default, formation_status, formation_ready_turn, unit_type, personnel
     FROM simulation_army_groups WHERE simulation_id = ?;`,
    [simulationId]
  );
  const stacks = await all(
    `SELECT group_id, category, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks
     WHERE simulation_id = ? GROUP BY group_id, category;`,
    [simulationId]
  );
  const zones = resolveGroupZones(groups);
  const countsByGroup = new Map();
  stacks.forEach((row) => {
    const key = Number(row.group_id);
    if (!countsByGroup.has(key)) countsByGroup.set(key, new Map());
    countsByGroup.get(key).set(row.category, Number(row.quantity ?? 0));
  });

  const byArmy = new Map();
  for (const group of groups) {
    const armyId = Number(group.army_id);
    if (!byArmy.has(armyId)) byArmy.set(armyId, { missing: {}, reserve: {} });
    const entry = byArmy.get(armyId);
    const counts = countsByGroup.get(Number(group.id)) ?? new Map();
    if (resolveGroupZone(zones, group.id).zone === ARMY_ZONE.RESERVE) {
      counts.forEach((quantity, category) => { entry.reserve[category] = (entry.reserve[category] ?? 0) + quantity; });
      continue;
    }
    const capacity = group.group_type === 'unit' ? resolveUnitCapacity(group.unit_type, group.personnel) : null;
    if (!capacity) continue;
    Object.entries(capacity).forEach(([category, maximum]) => {
      entry.missing[category] = (entry.missing[category] ?? 0) + Math.max(0, maximum - (counts.get(category) ?? 0));
    });
  }

  const gaps = {};
  byArmy.forEach(({ missing, reserve }) => {
    missing.small_arms = (missing.small_arms ?? 0) + sumReserveSoldierNeeds(reserve);
    Object.entries(missing).forEach(([category, value]) => {
      gaps[category] = (gaps[category] ?? 0) + Math.max(0, value - (reserve[category] ?? 0));
    });
  });
  return gaps;
}

export { loadFormationGapsByCategory };
