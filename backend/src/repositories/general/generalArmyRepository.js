import { all } from '../../config/database.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { resolveUnitCapacity } from '../../../../shared/weapons/unitFormationPolicy.js';
import { resolveWeaponUnitPoints } from '../../../../shared/weapons/weaponPoints.js';
import { resolveArmyStackCondition, resolveBaseStats } from '../../models/weaponAgingPolicy.js';
import { resolveModernizationQuote, resolveWeaponPrice } from '../../models/weaponPricingPolicy.js';
import { findSimulationCurrentDate } from '../simulationArmyStructureShared.js';
import { loadLateContracts, loadOpenTenderCategories } from './generalProcurementRepository.js';
import { loadModernizationCostFactor } from '../../services/developmentCompany/developmentStatePerks.js';

// Logisticki model vojske za planere generala (REQ-SW-395..397): grupe sa komadima i tablicom, stekovi sa
// stanjem i ponudom modernizacije, Rezerva i neisporucene kolicine.
const MAX_MODERNIZATION_LEVEL = 3;

function addCount(target, category, quantity) {
  target[category] = (target[category] ?? 0) + quantity;
}

function modernizationQuote(stack, costFactor) {
  if (Number(stack.modernization_level ?? 0) >= MAX_MODERNIZATION_LEVEL) return null;
  const base = resolveBaseStats(stack);
  const quote = resolveModernizationQuote({ category: stack.category, ...base });
  if (!quote.hasGain) return null;
  return { unitCost: quote.unitCost * costFactor, pointsGain: resolveWeaponUnitPoints(quote.after) - resolveWeaponUnitPoints(base) };
}

// Neisporuceno: serije ugovora, ponude van tendera i otvoren tender jednom (ne svaka ponuda na njega, REQ-SW-499).
async function loadPendingByCategory(armyId) {
  const rows = await all(
    `SELECT p.category, SUM(b.quantity) AS quantity FROM simulation_procurement_batches b
     INNER JOIN simulation_procurement_contracts c ON c.id = b.contract_id
     INNER JOIN simulation_company_products p ON p.id = c.product_id
     WHERE c.army_id = ? AND b.status <> 'delivered' AND c.status NOT IN ('completed', 'cancelled')
     GROUP BY p.category
     UNION ALL
     SELECT p.category, SUM(n.quantity) AS quantity FROM simulation_procurement_negotiations n
     INNER JOIN simulation_company_products p ON p.id = n.product_id
     WHERE n.army_id = ? AND n.status = 'offered'
       AND NOT EXISTS (SELECT 1 FROM simulation_procurement_tender_bids tb WHERE tb.negotiation_id = n.id)
     GROUP BY p.category
     UNION ALL
     SELECT category, SUM(quantity) AS quantity FROM simulation_procurement_tenders
     WHERE army_id = ? AND status = 'open' GROUP BY category;`,
    [armyId, armyId, armyId]
  );
  const pending = {};
  rows.forEach((row) => addCount(pending, row.category, Number(row.quantity) || 0));
  return pending;
}

async function loadEngagedByGroup(armyId) {
  const rows = await all("SELECT group_id, battle_id FROM simulation_battle_engagements WHERE army_id = ? AND status = 'active' AND group_id IS NOT NULL;", [armyId]);
  return new Map(rows.map((row) => [Number(row.group_id), Number(row.battle_id)]));
}

async function loadGeneralArmy(simulationId, armyId, knownEngaged = null) {
  const engagedByGroup = knownEngaged ?? await loadEngagedByGroup(armyId);
  const groupRows = await all(
    `SELECT id, parent_group_id, group_type, is_default, unit_type, personnel, name, formation_status, formation_ready_turn, map_cell, branch_kind, elite_level
     FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ?;`,
    [simulationId, armyId]
  );
  const stackRows = await all('SELECT * FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND army_id = ?;', [simulationId, armyId]);
  const zones = resolveGroupZones(groupRows);
  const date = await findSimulationCurrentDate(simulationId);
  const [army] = await all('SELECT state_id FROM simulation_armies WHERE id = ?;', [armyId]);
  const modernizationFactor = await loadModernizationCostFactor(Number(simulationId), army?.state_id);
  const countsByGroup = new Map();
  const reserveCounts = {};
  stackRows.forEach((stack) => {
    const groupId = Number(stack.group_id);
    if (!countsByGroup.has(groupId)) countsByGroup.set(groupId, {});
    addCount(countsByGroup.get(groupId), stack.category, Number(stack.quantity) || 0);
    if (resolveGroupZone(zones, groupId).zone === ARMY_ZONE.RESERVE) addCount(reserveCounts, stack.category, Number(stack.quantity) || 0);
  });
  const groups = groupRows.map((row) => {
    const zone = resolveGroupZone(zones, row.id);
    const counts = countsByGroup.get(Number(row.id)) ?? {};
    const isUnit = row.group_type === 'unit' && Number(row.is_default) !== 1;
    return {
      id: Number(row.id), parentId: row.parent_group_id === null ? null : Number(row.parent_group_id), type: row.group_type,
      isDefault: Number(row.is_default) === 1, branchKind: row.branch_kind ?? null, unitType: row.unit_type, eliteLevel: Number(row.elite_level) || 1, personnel: Number(row.personnel) || 0, name: row.name,
      zone: zone.zone, phase: zone.phase, formationStatus: row.formation_status ?? null, cell: row.map_cell === null ? null : Number(row.map_cell),
      engagedBattleId: engagedByGroup.get(Number(row.id)) ?? null, counts,
      capacity: isUnit && zone.zone !== ARMY_ZONE.RESERVE ? resolveUnitCapacity(row.unit_type, row.personnel, counts.small_arms ?? 0) : null
    };
  });
  const stacks = stackRows.map((stack) => ({
    id: Number(stack.id), groupId: Number(stack.group_id), category: stack.category, name: stack.name, quantity: Number(stack.quantity) || 0,
    modernizationLevel: Number(stack.modernization_level ?? 0), inTransit: Boolean(stack.transit_kind),
    condition: date ? resolveArmyStackCondition(stack, date) : 1, quote: modernizationQuote(stack, modernizationFactor),
    inReserve: resolveGroupZone(zones, Number(stack.group_id)).zone === ARMY_ZONE.RESERVE,
    unitPoints: resolveWeaponUnitPoints(resolveBaseStats(stack)),
    // Prodaja drugoj državi ide po sadašnjem stanju (REQ-SW-1534).
    price: resolveWeaponPrice(stack), currentPoints: resolveWeaponUnitPoints(stack)
  }));
  return {
    simulationId, armyId: Number(armyId), groups, stacks, reserveCounts,
    reserveGroupId: groups.find((group) => group.isDefault)?.id ?? null,
    pendingByCategory: await loadPendingByCategory(armyId),
    lateContracts: await loadLateContracts(armyId),
    openTenderCategories: await loadOpenTenderCategories(armyId),
    spendable: 0, offers: {}
  };
}

export { loadGeneralArmy };
