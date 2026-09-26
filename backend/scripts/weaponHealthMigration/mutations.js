import { ACTIVE_WEAPON_HEALTH_MULTIPLIER } from '../../src/models/weaponHealthBalancePolicy.js';
import { MIGRATION_ID, RESTORED_STACKS, TARGET } from './restoreBattle12Plan.js';

async function createMigrationLog(database) {
  await database.exec(`
    CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      details TEXT NOT NULL
    );
  `);
}

async function doublePersistedHealth(database) {
  const army = await database.run(
    'UPDATE simulation_army_weapon_stacks SET health = health * ?;',
    [ACTIVE_WEAPON_HEALTH_MULTIPLIER]
  );
  const market = await database.run(
    'UPDATE simulation_market_weapons SET health = health * ?;',
    [ACTIVE_WEAPON_HEALTH_MULTIPLIER]
  );
  return { armyRows: army.changes, marketRows: market.changes };
}

async function restoreDeletedBattleStacks(database) {
  for (const planned of RESTORED_STACKS) {
    const snapshot = await database.get(
      `SELECT es.*, e.army_id, e.group_id
       FROM simulation_battle_engagement_stacks es
       JOIN simulation_battle_engagements e ON e.id = es.engagement_id
       WHERE es.id = ? AND es.battle_id = ? AND es.stack_id IS NULL;`,
      [planned.snapshotId, TARGET.battleId]
    );

    if (!snapshot) {
      throw new Error(`Nedostaje snapshot ${planned.snapshotId} za stack ${planned.stackId}.`);
    }

    await database.run(
      `INSERT INTO simulation_army_weapon_stacks (
         id, simulation_id, army_id, group_id, market_weapon_id, name, category,
         attack, defense, health, price, quantity, purchase_year,
         modernization_level, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        planned.stackId,
        TARGET.simulationId,
        snapshot.army_id,
        snapshot.group_id,
        planned.marketWeaponId,
        snapshot.name,
        snapshot.category,
        snapshot.attack,
        snapshot.defense,
        Number(snapshot.health) * ACTIVE_WEAPON_HEALTH_MULTIPLIER,
        planned.price,
        snapshot.initial_quantity,
        planned.purchaseYear,
        planned.modernizationLevel,
        planned.createdAt
      ]
    );
    await database.run(
      'UPDATE simulation_battle_engagement_stacks SET stack_id = ? WHERE id = ?;',
      [planned.stackId, planned.snapshotId]
    );
  }
}

async function restoreAllEngagedStacksToSnapshot(database) {
  const result = await database.run(
    `UPDATE simulation_army_weapon_stacks
     SET
       attack = (SELECT es.attack FROM simulation_battle_engagement_stacks es WHERE es.battle_id = ? AND es.stack_id = simulation_army_weapon_stacks.id),
       defense = (SELECT es.defense FROM simulation_battle_engagement_stacks es WHERE es.battle_id = ? AND es.stack_id = simulation_army_weapon_stacks.id),
       health = (SELECT es.health * ? FROM simulation_battle_engagement_stacks es WHERE es.battle_id = ? AND es.stack_id = simulation_army_weapon_stacks.id),
       quantity = (SELECT es.initial_quantity FROM simulation_battle_engagement_stacks es WHERE es.battle_id = ? AND es.stack_id = simulation_army_weapon_stacks.id)
     WHERE id IN (
       SELECT stack_id FROM simulation_battle_engagement_stacks
       WHERE battle_id = ? AND stack_id IS NOT NULL
     );`,
    [TARGET.battleId, TARGET.battleId, ACTIVE_WEAPON_HEALTH_MULTIPLIER, TARGET.battleId, TARGET.battleId, TARGET.battleId]
  );

  if (Number(result.changes) !== TARGET.expectedSnapshotCount) {
    throw new Error(`Ocekivano je ${TARGET.expectedSnapshotCount} obnovljenih stackova, dobijeno ${result.changes}.`);
  }
}

async function resetBattle(database) {
  await database.run('DELETE FROM simulation_battle_casualties WHERE battle_id = ?;', [TARGET.battleId]);
  await database.run('DELETE FROM simulation_battle_rounds WHERE battle_id = ?;', [TARGET.battleId]);
  await database.run(
    `UPDATE simulation_states SET territories = territories - ? WHERE id = ?;`,
    [TARGET.transferredTerritory, TARGET.gainingStateId]
  );
  await database.run(
    `UPDATE simulation_states SET territories = territories + ? WHERE id = ?;`,
    [TARGET.transferredTerritory, TARGET.losingStateId]
  );
  await database.run(
    `UPDATE simulation_battles
     SET status = 'active', front_position = 0, rounds_played = 0,
         end_turn_number = NULL, end_year = NULL, end_month = NULL,
         completion_reason = NULL, outcome = NULL, territory_transfer = 0,
         version = version + 1
     WHERE id = ?;`,
    [TARGET.battleId]
  );
  await database.run(
    `UPDATE simulation_battle_engagements
     SET status = 'active', released_turn_number = NULL
     WHERE battle_id = ?;`,
    [TARGET.battleId]
  );
  await database.run(
    `UPDATE simulation_battle_engagement_stacks
     SET health = health * ?
     WHERE battle_id IN (SELECT id FROM simulation_battles WHERE status = 'active');`,
    [ACTIVE_WEAPON_HEALTH_MULTIPLIER]
  );
}

async function refreshCachedArmyMetrics(database) {
  const categoryColumns = [
    ['armored_vehicle_count', 'armored_vehicles'],
    ['artillery_count', 'artillery'],
    ['tank_count', 'tanks'],
    ['pvo_count', 'pvo'],
    ['helicopter_count', 'helicopters'],
    ['airplane_count', 'aircraft']
  ];

  for (const [column, category] of categoryColumns) {
    await database.run(
      `UPDATE simulation_army_groups SET ${column} = COALESCE((
         SELECT SUM(quantity) FROM simulation_army_weapon_stacks s
         WHERE s.group_id = simulation_army_groups.id AND s.category = ?
       ), 0);`,
      [category]
    );
    await database.run(
      `UPDATE simulation_armies SET ${column} = COALESCE((
         SELECT SUM(quantity) FROM simulation_army_weapon_stacks s
         WHERE s.army_id = simulation_armies.id AND s.category = ?
       ), 0);`,
      [category]
    );
  }

  await database.exec(`
    UPDATE simulation_army_groups SET points = COALESCE((
      SELECT SUM(((attack + defense + health) / 3.0) * quantity)
      FROM simulation_army_weapon_stacks s WHERE s.group_id = simulation_army_groups.id
    ), 0);
    UPDATE simulation_armies SET points = COALESCE((
      SELECT SUM(((attack + defense + health) / 3.0) * quantity)
      FROM simulation_army_weapon_stacks s WHERE s.army_id = simulation_armies.id
    ), 0);
  `);
}

async function applyMutations(database) {
  await createMigrationLog(database);
  const doubled = await doublePersistedHealth(database);
  await restoreDeletedBattleStacks(database);
  await restoreAllEngagedStacksToSnapshot(database);
  await resetBattle(database);
  await refreshCachedArmyMetrics(database);
  const details = JSON.stringify({
    healthMultiplier: ACTIVE_WEAPON_HEALTH_MULTIPLIER,
    ...doubled,
    restoredBattleId: TARGET.battleId,
    restoredStackRows: RESTORED_STACKS.length
  });
  await database.run(
    'INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);',
    [MIGRATION_ID, details]
  );
  return { ...doubled, details };
}

export { applyMutations };
