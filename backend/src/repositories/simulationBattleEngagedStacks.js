import { all } from '../config/database.js';

function normalizeEngagedStackRow(row) {
  return {
    stackId: Number(row.stack_id),
    engagementId: Number(row.engagement_id),
    battleId: Number(row.battle_id),
    side: row.side,
    participantId: Number(row.participant_id),
    stateId: row.state_id === null ? null : Number(row.state_id),
    stateName: row.state_name_snapshot,
    armyId: row.army_id === null ? null : Number(row.army_id),
    armyName: row.army_name_snapshot,
    groupId: row.group_id === null ? null : Number(row.group_id),
    groupName: row.group_name_snapshot,
    isUnContingent: Number(row.is_un_contingent ?? 0) === 1,
    name: row.name,
    category: row.category,
    attack: Number(row.attack),
    defense: Number(row.defense),
    health: Number(row.health),
    quantity: Number(row.quantity)
  };
}

async function listEngagedStacks(battleId) {
  const rows = await all(
    `
      SELECT
        s.id AS stack_id,
        e.id AS engagement_id,
        e.battle_id,
        e.side,
        e.participant_id,
        e.state_id,
        e.state_name_snapshot,
        e.army_id,
        e.army_name_snapshot,
        e.group_id,
        e.group_name_snapshot,
        e.is_un_contingent,
        s.name,
        s.category,
        s.attack,
        s.defense,
        s.health,
        s.quantity
      FROM simulation_battle_engagements e
      INNER JOIN simulation_army_weapon_stacks s ON s.group_id = e.group_id
      WHERE e.battle_id = ? AND e.status = 'active' AND s.quantity > 0 AND s.transit_kind IS NULL
      ORDER BY e.id ASC, s.id ASC;
    `,
    [battleId]
  );

  return rows.map(normalizeEngagedStackRow);
}

async function listBattleEngagementRows(battleId) {
  return all(
    `
      SELECT
        e.*,
        p.side AS war_side,
        CASE
          WHEN e.status = 'active' THEN COALESCE(a.name, e.army_name_snapshot)
          ELSE e.army_name_snapshot
        END AS current_army_name,
        CASE
          WHEN e.status = 'active' THEN COALESCE(g.name, e.group_name_snapshot)
          ELSE e.group_name_snapshot
        END AS current_group_name,
        g.unit_type AS current_unit_type,
        st.color AS state_color
      FROM simulation_battle_engagements e
      INNER JOIN simulation_war_participants p ON p.id = e.participant_id
      LEFT JOIN simulation_armies a ON a.id = e.army_id
      LEFT JOIN simulation_army_groups g ON g.id = e.group_id
      LEFT JOIN simulation_states st ON st.id = e.state_id
      WHERE e.battle_id = ?
      ORDER BY e.side ASC, e.id ASC;
    `,
    [battleId]
  );
}

async function countActiveWeaponsForStates(stateIds) {
  if (stateIds.length === 0) {
    return 0;
  }

  const placeholders = stateIds.map(() => '?').join(', ');
  const [row] = await all(
    `
      SELECT COALESCE(SUM(s.quantity), 0) AS total_quantity
      FROM simulation_army_weapon_stacks s
      INNER JOIN simulation_armies a ON a.id = s.army_id
      WHERE a.state_id IN (${placeholders});
    `,
    stateIds
  );

  return Number(row?.total_quantity ?? 0);
}

export { countActiveWeaponsForStates, listBattleEngagementRows, listEngagedStacks };
