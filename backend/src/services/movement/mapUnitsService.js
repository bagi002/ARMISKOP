import { all } from '../../config/database.js';
import {
  isBaseBound, resolveFormationSpeed, resolveReserveDisplayCell, resolveReserveSpeedFactor, resolveUnitSpeed
} from '../../../../shared/movement/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import {
  WEAPON_CATEGORY_ORDER, resolveArmedSoldiers, resolveStaffingFill, resolveUnitCapacity
} from '../../../../shared/weapons/unitFormationPolicy.js';
import { weaponPointsSql } from '../../../../shared/weapons/weaponPoints.js';
import { resolveGroupSymbolFields } from '../../models/armyGroupSymbolModel.js';
import { loadMovementRelations } from '../../repositories/movement/movementRelationsRepository.js';
import { listActiveDeployments } from '../../repositories/alliedDeployment/alliedDeploymentRepository.js';
import { ensureUnitPositions, listMovementGroupRows, parseOrder } from '../../repositories/movement/unitPositionRepository.js';

// Jedinice za mapu (REQ-SW-351): sve grupe van zone Rezerve sa poljima NATO oznake, ljudima, vojnicima,
// popunjenoscu, celijom (jedinice), naredjenjem sa putanjom i brzinom. Ovdje su sve jedinice; maglu rata
// (i skrivanje tudje gerile, REQ-SW-1150) primjenjuje mapFogService za igraca u SP/MP.
async function listGroupArmament(simulationId) {
  const rows = await all(
    `SELECT group_id, category, SUM(quantity) AS quantity, SUM(quantity * ${weaponPointsSql()}) AS points
     FROM simulation_army_weapon_stacks WHERE simulation_id = ? GROUP BY group_id, category;`,
    [simulationId]
  );
  const countsByGroup = new Map();
  const pointsByGroup = new Map();
  rows.forEach((row) => {
    const key = Number(row.group_id);
    if (!countsByGroup.has(key)) countsByGroup.set(key, {});
    countsByGroup.get(key)[row.category] = Number(row.quantity) || 0;
    pointsByGroup.set(key, (pointsByGroup.get(key) ?? 0) + (Number(row.points) || 0));
  });
  return { countsByGroup, pointsByGroup };
}

function unitStaffing(row, counts) {
  const capacity = resolveUnitCapacity(row.unit_type, row.personnel, counts.small_arms ?? 0);
  const capacityRows = capacity ? WEAPON_CATEGORY_ORDER.map((category) => ({ current: counts[category] ?? 0, maximum: capacity[category] })) : [];
  return { capacityRows, soldiers: resolveArmedSoldiers(row.personnel, counts.small_arms ?? 0) };
}

async function listEngagedBattles(simulationId) {
  const rows = await all("SELECT group_id, battle_id FROM simulation_battle_engagements WHERE simulation_id = ? AND status = 'active';", [simulationId]);
  return new Map(rows.map((row) => [Number(row.group_id), Number(row.battle_id)]));
}

// Poslate jedinice (REQ-SW-937): ko komanduje i za koga ratuju; magla rata to krije od ostalih igraca.
async function mapDeploymentsByGroup(simulationId) {
  return new Map((await listActiveDeployments(simulationId)).map(({ id, groupId, senderStateId, senderName, recipientStateId, recipientName }) => (
    [groupId, { id, senderStateId, senderName, recipientStateId, recipientName }]
  )));
}

function resolveSpeeds(unitRows) {
  const typesByFormation = new Map();
  unitRows.forEach((row) => {
    const formationId = parseOrder(row.map_order)?.formationId;
    if (formationId === null || formationId === undefined) return;
    if (!typesByFormation.has(formationId)) typesByFormation.set(formationId, []);
    typesByFormation.get(formationId).push(row.unit_type);
  });
  return (row) => {
    const formationId = parseOrder(row.map_order)?.formationId;
    return formationId === null || formationId === undefined ? resolveUnitSpeed(row.unit_type) : resolveFormationSpeed(typesByFormation.get(formationId));
  };
}

async function buildVisibleMapUnits(simulationId, _viewer = null) {
  const movement = await loadMovementRelations(simulationId);
  await ensureUnitPositions(simulationId, movement.relations);
  const rows = await listMovementGroupRows(simulationId);
  const zones = resolveGroupZones(rows);
  const symbolById = resolveGroupSymbolFields(rows);
  const { countsByGroup, pointsByGroup } = await listGroupArmament(simulationId);
  const engagedByGroup = await listEngagedBattles(simulationId);
  const deploymentByGroup = await mapDeploymentsByGroup(simulationId);
  // Vid vojske (KoV, RV i PVO) nije formacija na mapi (REQ-SW-470); njegova djeca su na vrhu.
  // Rezervni sastav na putu ostaje vidljiv u celiji/gradu polaska do dolaska (REQ-SW-501).
  const visible = rows.filter((row) => Number(row.is_default) !== 1 && !row.branch_kind
    && resolveGroupZone(zones, row.id).zone !== ARMY_ZONE.RESERVE);
  const visibleIds = new Set(visible.map((row) => Number(row.id)));
  const baseSpeedOf = resolveSpeeds(visible.filter((row) => row.group_type === 'unit'));
  const speedOf = (row) => baseSpeedOf(row) * resolveReserveSpeedFactor(resolveGroupZone(zones, row.id));
  const staffing = new Map(visible.filter((row) => row.group_type === 'unit').map((row) => [Number(row.id), unitStaffing(row, countsByGroup.get(Number(row.id)) ?? {})]));
  const unitsByAncestor = indexUnitsByAncestor(rows, visible.filter((row) => row.group_type === 'unit'));
  const unitsUnder = (id) => unitsByAncestor.get(id) ?? [];

  return visible.map((row) => {
    const id = Number(row.id);
    const symbol = symbolById.get(id) ?? {};
    const zone = resolveGroupZone(zones, id);
    const order = row.group_type === 'unit' ? parseOrder(row.map_order) : null;
    const units = row.group_type === 'unit' ? [row] : unitsUnder(id);
    const parts = units.map((unit) => staffing.get(Number(unit.id))).filter(Boolean);
    return {
      id,
      armyId: Number(row.army_id),
      armyName: row.army_name,
      stateId: Number(row.state_id),
      parentId: visibleIds.has(Number(row.parent_group_id)) ? Number(row.parent_group_id) : null,
      type: row.group_type,
      name: row.name,
      level: symbol.nameLevel ?? null,
      number: symbol.nameNumber ?? null,
      unitType: symbol.unitType ?? null,
      dominantTypes: symbol.dominantUnitTypes ?? [],
      personnel: units.reduce((sum, unit) => sum + Number(unit.personnel || 0), 0),
      soldiers: parts.reduce((sum, part) => sum + part.soldiers, 0),
      // Samo jedinica nosi poene (REQ-SW-1436): zbir formacije bi kroz maglu odao dijelove koje igrač ne vidi.
      points: row.group_type === 'unit' ? Math.round(pointsByGroup.get(id) ?? 0) : null,
      fill: resolveStaffingFill(parts.flatMap((part) => part.capacityRows)),
      cell: row.group_type === 'unit' && row.map_cell !== null
        ? resolveReserveDisplayCell(zone, order, row.map_cell)
        : null,
      progress: Number(row.move_progress) || 0,
      zone: zone.zone,
      order,
      speed: row.group_type === 'unit' ? speedOf(row) : null,
      // Bez neprijatelja „Napadni“ nema cilja, pa ga panel zaključava (REQ-SW-1436).
      hasEnemies: (movement.relations.enemies[String(row.state_id)] ?? []).length > 0,
      isBaseBound: row.group_type === 'unit' && isBaseBound(row.unit_type),
      // Gerila vlade u egzilu (REQ-SW-698): susret samo na istoj celiji.
      isGuerrilla: row.group_type === 'unit' && Number(row.is_guerrilla) === 1,
      engagedBattleId: engagedByGroup.get(id) ?? null,
      deployment: deploymentByGroup.get(id) ?? null
    };
  });
}

// Map(id holdinga -> njegove jedinice na svim nivoima ispod), redom kojim su jedinice date (Issue #619).
// Svaka jedinica jednom obilazi svoje pretke, pa trajanje raste linearno sa velicinom vojske.
function indexUnitsByAncestor(rows, units) {
  const byId = new Map(rows.map((row) => [Number(row.id), row]));
  const unitsByAncestor = new Map();
  units.forEach((unit) => {
    const seen = new Set();
    for (let parent = byId.get(Number(unit.parent_group_id)); parent && !seen.has(Number(parent.id)); parent = byId.get(Number(parent.parent_group_id))) {
      const key = Number(parent.id);
      seen.add(key);
      if (!unitsByAncestor.has(key)) unitsByAncestor.set(key, []);
      unitsByAncestor.get(key).push(unit);
    }
  });
  return unitsByAncestor;
}

export { buildVisibleMapUnits, indexUnitsByAncestor };
