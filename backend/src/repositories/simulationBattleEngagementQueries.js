import { all, run } from '../config/database.js';

async function listArmyRowsForParticipants(simulationId, stateIds) {
  if (stateIds.length === 0) {
    return [];
  }

  const placeholders = stateIds.map(() => '?').join(', ');

  return all(
    `
      SELECT id, state_id, name
      FROM simulation_armies
      WHERE simulation_id = ? AND state_id IN (${placeholders});
    `,
    [simulationId, ...stateIds]
  );
}

async function listGroupRowsForArmies(simulationId, armyIds) {
  if (armyIds.length === 0) {
    return [];
  }

  const placeholders = armyIds.map(() => '?').join(', ');

  return all(
    `
      SELECT id, army_id, parent_group_id, group_type, name, is_default, formation_status, formation_ready_turn
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id IN (${placeholders})
      ORDER BY id ASC;
    `,
    [simulationId, ...armyIds]
  );
}

async function listStackRowsForGroups(simulationId, groupIds) {
  if (groupIds.length === 0) {
    return [];
  }

  const placeholders = groupIds.map(() => '?').join(', ');

  return all(
    `
      SELECT id, army_id, group_id, name, category, attack, defense, health, quantity
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ? AND group_id IN (${placeholders}) AND quantity > 0 AND transit_kind IS NULL;
    `,
    [simulationId, ...groupIds]
  );
}

async function listLockedGroupIds(groupIds) {
  if (groupIds.length === 0) {
    return new Set();
  }

  const placeholders = groupIds.map(() => '?').join(', ');
  const rows = await all(
    `
      SELECT group_id
      FROM simulation_battle_engagements
      WHERE status = 'active' AND group_id IN (${placeholders});
    `,
    groupIds
  );

  return new Set(rows.map((row) => Number(row.group_id)));
}

async function insertEngagementRow(simulationId, battleId, side, engagement, turnNumber) {
  const insertResult = await run(
    `
      INSERT INTO simulation_battle_engagements (
        simulation_id,
        battle_id,
        side,
        participant_id,
        state_id,
        state_name_snapshot,
        army_id,
        army_name_snapshot,
        group_id,
        group_name_snapshot,
        status,
        joined_turn_number,
        is_un_contingent
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?);
    `,
    [
      simulationId,
      battleId,
      side,
      engagement.participantId,
      engagement.stateId,
      engagement.stateName,
      engagement.armyId,
      engagement.armyName,
      engagement.groupId,
      engagement.groupName,
      turnNumber,
      engagement.isUnContingent ? 1 : 0
    ]
  );

  return Number(insertResult.lastID);
}

async function insertEngagementStackSnapshot(simulationId, battleId, engagementId, stackRow) {
  await run(
    `
      INSERT INTO simulation_battle_engagement_stacks (
        simulation_id,
        battle_id,
        engagement_id,
        stack_id,
        name,
        category,
        attack,
        defense,
        health,
        initial_quantity
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      battleId,
      engagementId,
      Number(stackRow.id),
      stackRow.name,
      stackRow.category,
      Number(stackRow.attack),
      Number(stackRow.defense),
      Number(stackRow.health),
      Number(stackRow.quantity)
    ]
  );
}

async function insertEngagements(simulationId, battleId, side, engagements, turnNumber) {
  for (const engagement of engagements) {
    const engagementId = await insertEngagementRow(simulationId, battleId, side, engagement, turnNumber);

    for (const stackRow of engagement.stacks) {
      await insertEngagementStackSnapshot(simulationId, battleId, engagementId, stackRow);
    }
  }
}

export {
  insertEngagements,
  listArmyRowsForParticipants,
  listGroupRowsForArmies,
  listLockedGroupIds,
  listStackRowsForGroups
};
