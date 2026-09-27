import { all, run } from '../config/database.js';

async function findActiveGroupEngagement(groupId) {
  const [row] = await all(
    `
      SELECT e.*, b.name AS battle_name
      FROM simulation_battle_engagements e
      INNER JOIN simulation_battles b ON b.id = e.battle_id
      WHERE e.group_id = ? AND e.status = 'active' AND b.status = 'active'
      LIMIT 1;
    `,
    [groupId]
  );

  return row ?? null;
}

async function insertUnitEngagement(engagement, unit) {
  const result = await run(
    `
      INSERT INTO simulation_battle_engagements (
        simulation_id, battle_id, side, participant_id, state_id, state_name_snapshot, army_id, army_name_snapshot,
        group_id, group_name_snapshot, status, joined_turn_number, is_un_contingent
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?);
    `,
    [
      engagement.simulation_id, engagement.battle_id, engagement.side, engagement.participant_id, engagement.state_id,
      engagement.state_name_snapshot, engagement.army_id, engagement.army_name_snapshot, unit.id, unit.name,
      engagement.joined_turn_number, engagement.is_un_contingent ?? 0
    ]
  );
  const engagementId = Number(result.lastID);

  await run(
    `
      INSERT INTO simulation_battle_engagement_stacks (
        simulation_id, battle_id, engagement_id, stack_id, name, category, attack, defense, health, initial_quantity
      )
      SELECT simulation_id, ?, ?, id, name, category, attack, defense, health, quantity
      FROM simulation_army_weapon_stacks
      WHERE group_id = ? AND quantity > 0;
    `,
    [engagement.battle_id, engagementId, unit.id]
  );
}

// Angazovana jedinica pretvorena u holding: u bitci nastavljaju sve nove jedinice tog holdinga
// (ista bitka, strana i ucesnik), a prvobitno angazovanje se zatvara kao "converted_to_holding".
async function transferEngagementToHoldingUnits(groupId, units) {
  const engagement = await findActiveGroupEngagement(groupId);
  if (!engagement) return null;

  const [simulation] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [engagement.simulation_id]);
  await run(
    `
      UPDATE simulation_battle_engagements
      SET status = 'released', released_turn_number = ?, release_reason = 'converted_to_holding'
      WHERE id = ?;
    `,
    [Number(simulation?.turn_number ?? 0), engagement.id]
  );
  for (const unit of units) {
    await insertUnitEngagement(engagement, unit);
  }
  await run('UPDATE simulation_battles SET version = version + 1 WHERE id = ?;', [engagement.battle_id]);
  return Number(engagement.battle_id);
}

export { findActiveGroupEngagement, transferEngagementToHoldingUnits };
