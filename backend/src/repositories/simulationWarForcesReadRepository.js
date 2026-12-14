import { weaponPointsSql } from '../../../shared/weapons/weaponPoints.js';
import { all } from '../config/database.js';
import { resolveGroupSymbolFields } from '../models/armyGroupSymbolModel.js';
import { buildArmyForceTree } from '../models/warForceTreeModel.js';
import { ARMY_ZONE, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';

async function listStateArmyRows(simulationId, stateIds) {
  if (stateIds.length === 0) {
    return [];
  }

  const placeholders = stateIds.map(() => '?').join(', ');

  return all(
    `
      SELECT id, state_id, name
      FROM simulation_armies
      WHERE simulation_id = ? AND state_id IN (${placeholders})
      ORDER BY name COLLATE NOCASE ASC, id ASC;
    `,
    [simulationId, ...stateIds]
  );
}

async function listArmyGroupRows(simulationId, armyIds) {
  if (armyIds.length === 0) {
    return [];
  }

  const placeholders = armyIds.map(() => '?').join(', ');

  return all(
    `
      SELECT id, army_id, parent_group_id, group_type, name, is_default, formation_status, formation_ready_turn,
        unit_type, personnel, name_ordinal
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id IN (${placeholders})
      ORDER BY id ASC;
    `,
    [simulationId, ...armyIds]
  );
}

async function listGroupStackSummaries(simulationId, armyIds) {
  if (armyIds.length === 0) {
    return [];
  }

  const placeholders = armyIds.map(() => '?').join(', ');

  return all(
    `
      SELECT group_id, category, SUM(quantity) AS quantity, SUM(quantity * ${weaponPointsSql()}) AS points
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ? AND army_id IN (${placeholders}) AND quantity > 0
      GROUP BY group_id, category;
    `,
    [simulationId, ...armyIds]
  );
}

async function listStateColorRows(stateIds) {
  if (stateIds.length === 0) {
    return [];
  }

  return all(`SELECT id, color FROM simulation_states WHERE id IN (${stateIds.map(() => '?').join(', ')});`, stateIds);
}

async function listEngagedGroupRows(simulationId) {
  return all(
    `
      SELECT e.group_id, e.battle_id, b.name AS battle_name
      FROM simulation_battle_engagements e
      INNER JOIN simulation_battles b ON b.id = e.battle_id
      WHERE e.simulation_id = ? AND e.status = 'active' AND e.group_id IS NOT NULL;
    `,
    [simulationId]
  );
}

function indexRowsByArmyId(rows, resolveArmyId) {
  const rowsByArmyId = new Map();

  for (const row of rows) {
    const armyId = resolveArmyId(row);

    if (!armyId) {
      continue;
    }

    if (!rowsByArmyId.has(armyId)) {
      rowsByArmyId.set(armyId, []);
    }

    rowsByArmyId.get(armyId).push(row);
  }

  return rowsByArmyId;
}

// Rezerva i rezervni sastav (sa podstablom) ne mogu u bitku (REQ-SW-268, REQ-SW-299), pa se ne nude za izbor snaga.
function filterBattleReadyGroups(groupRows) {
  const zones = resolveGroupZones(groupRows);
  return groupRows.filter((row) => zones.get(Number(row.id))?.zone === ARMY_ZONE.ACTIVE);
}

function toUnForceOwner(unEntity) {
  return {
    id: null,
    stateId: unEntity.stateId,
    stateName: unEntity.stateName,
    participantType: 'un',
    isUnContingent: true,
    mandateSide: unEntity.mandateSide ?? null,
    mandateMissionMode: unEntity.mandateMissionMode ?? null
  };
}

// UN nije ucesnik rata; njegove vojske se nude samo strani rata za koju vazi mandat UN rezolucije (mandateSide).
async function listWarSideForces(simulationId, activeParticipants, unEntity = null) {
  const forceOwners = unEntity ? [...activeParticipants, toUnForceOwner(unEntity)] : activeParticipants;
  const stateIds = forceOwners.map((owner) => owner.stateId).filter((stateId) => stateId !== null);
  const armyRows = await listStateArmyRows(simulationId, stateIds);
  const armyIds = armyRows.map((armyRow) => Number(armyRow.id));
  const [allGroupRows, summaryRows, engagementRows, colorRows] = await Promise.all([
    listArmyGroupRows(simulationId, armyIds),
    listGroupStackSummaries(simulationId, armyIds),
    listEngagedGroupRows(simulationId),
    listStateColorRows(stateIds)
  ]);
  const colorByStateId = new Map(colorRows.map((row) => [Number(row.id), row.color ?? null]));
  const symbolByGroupId = resolveGroupSymbolFields(allGroupRows);

  const groupRows = filterBattleReadyGroups(allGroupRows);
  const engagementByGroupId = new Map(
    engagementRows.map((row) => [Number(row.group_id), { battleId: Number(row.battle_id), battleName: row.battle_name }])
  );
  const groupArmyIdById = new Map(groupRows.map((groupRow) => [Number(groupRow.id), Number(groupRow.army_id)]));
  const groupRowsByArmyId = indexRowsByArmyId(groupRows, (row) => Number(row.army_id));
  const summaryRowsByArmyId = indexRowsByArmyId(summaryRows, (row) => groupArmyIdById.get(Number(row.group_id)));

  return forceOwners.map((owner) => ({
    participantId: owner.id,
    stateId: owner.stateId,
    stateName: owner.stateName,
    stateColor: colorByStateId.get(Number(owner.stateId)) ?? null,
    participantType: owner.participantType,
    isUnContingent: Boolean(owner.isUnContingent),
    mandateSide: owner.mandateSide ?? null,
    mandateMissionMode: owner.mandateMissionMode ?? null,
    armies: armyRows
      .filter((armyRow) => Number(armyRow.state_id) === owner.stateId)
      .map((armyRow) =>
        buildArmyForceTree(
          armyRow,
          groupRowsByArmyId.get(Number(armyRow.id)) ?? [],
          summaryRowsByArmyId.get(Number(armyRow.id)) ?? [],
          engagementByGroupId,
          symbolByGroupId
        )
      )
  }));
}

export { listWarSideForces };
