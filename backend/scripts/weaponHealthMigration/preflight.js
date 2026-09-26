import { MIGRATION_ID, RESTORED_STACKS, TARGET } from './restoreBattle12Plan.js';

function assertCondition(condition, message) {
  if (!condition) {
    throw new Error(`Migracija je zaustavljena: ${message}`);
  }
}

function sameNumericSet(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

async function findAppliedMigration(database) {
  const table = await database.get(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'armiskop_data_migrations';`
  );

  if (!table) {
    return null;
  }

  return database.get('SELECT * FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID]);
}

async function readBaseline(database) {
  const [army, market, restore] = await Promise.all([
    database.get(
      `SELECT COUNT(*) row_count, COALESCE(SUM(quantity), 0) quantity,
              COALESCE(SUM(health * quantity), 0) weighted_health
       FROM simulation_army_weapon_stacks;`
    ),
    database.get(
      `SELECT COUNT(*) row_count, COALESCE(SUM(health), 0) health
       FROM simulation_market_weapons;`
    ),
    database.get(
      `SELECT COALESCE(SUM(initial_quantity), 0) quantity
       FROM simulation_battle_engagement_stacks
       WHERE battle_id = ? AND stack_id IS NULL;`,
      [TARGET.battleId]
    )
  ]);

  return { army, market, restore };
}

async function validateBattle(database) {
  const battle = await database.get('SELECT * FROM simulation_battles WHERE id = ?;', [TARGET.battleId]);
  assertCondition(battle, `bitka ${TARGET.battleId} ne postoji`);
  assertCondition(Number(battle.simulation_id) === TARGET.simulationId, 'bitka nije u simulaciji 9');
  assertCondition(Number(battle.war_id) === TARGET.warId, 'bitka nije u ratu 17');
  assertCondition(battle.status === 'completed', 'Bitka za Kasarne vise nije zavrsena');
  assertCondition(Number(battle.territory_transfer) === TARGET.transferredTerritory, 'teritorijalni rezultat bitke je promenjen');

  const counts = await database.get(
    `SELECT
       (SELECT COUNT(*) FROM simulation_battle_rounds WHERE battle_id = ?) round_count,
       (SELECT COUNT(*) FROM simulation_battle_casualties WHERE battle_id = ?) casualty_count,
       (SELECT COUNT(*) FROM simulation_battle_engagements WHERE battle_id = ?) engagement_count,
       (SELECT COUNT(*) FROM simulation_battle_engagement_stacks WHERE battle_id = ?) snapshot_count,
       (SELECT COUNT(*) FROM simulation_battle_engagement_stacks WHERE battle_id = ? AND stack_id IS NULL) missing_links;`,
    Array(5).fill(TARGET.battleId)
  );
  assertCondition(Number(counts.round_count) === TARGET.expectedRoundCount, 'broj krugova nije ocekivan');
  assertCondition(Number(counts.casualty_count) === TARGET.expectedCasualtyCount, 'broj zapisa gubitaka nije ocekivan');
  assertCondition(Number(counts.engagement_count) === TARGET.expectedEngagementCount, 'broj angazovanja nije ocekivan');
  assertCondition(Number(counts.snapshot_count) === TARGET.expectedSnapshotCount, 'broj snapshotova nije ocekivan');
  assertCondition(Number(counts.missing_links) === RESTORED_STACKS.length, 'broj obrisanih stack veza nije ocekivan');

  const released = await database.get(
    `SELECT COUNT(*) count FROM simulation_battle_engagements WHERE battle_id = ? AND status = 'released';`,
    [TARGET.battleId]
  );
  assertCondition(Number(released.count) === TARGET.expectedEngagementCount, 'nisu sva angazovanja oslobodjena');

  const conflicts = await database.get(
    `SELECT COUNT(*) count
     FROM simulation_battle_engagements source
     JOIN simulation_battle_engagements active ON active.group_id = source.group_id
     WHERE source.battle_id = ? AND active.status = 'active';`,
    [TARGET.battleId]
  );
  assertCondition(Number(conflicts.count) === 0, 'jedna jedinica je u medjuvremenu angazovana u drugoj aktivnoj bitci');
}

async function validateRestorePlan(database) {
  const plannedSnapshotIds = RESTORED_STACKS.map((entry) => entry.snapshotId).sort((a, b) => a - b);
  const plannedStackIds = RESTORED_STACKS.map((entry) => entry.stackId).sort((a, b) => a - b);
  const missingSnapshots = await database.all(
    `SELECT id FROM simulation_battle_engagement_stacks
     WHERE battle_id = ? AND stack_id IS NULL ORDER BY id;`,
    [TARGET.battleId]
  );
  const casualtyStacks = await database.all(
    `SELECT DISTINCT stack_id FROM simulation_battle_casualties
     WHERE battle_id = ? ORDER BY stack_id;`,
    [TARGET.battleId]
  );
  const occupiedIds = await database.get(
    `SELECT COUNT(*) count FROM simulation_army_weapon_stacks
     WHERE id IN (${RESTORED_STACKS.map(() => '?').join(', ')});`,
    plannedStackIds
  );

  assertCondition(sameNumericSet(missingSnapshots.map((row) => Number(row.id)), plannedSnapshotIds), 'snapshot plan se ne poklapa sa obrisanim stackovima');
  assertCondition(sameNumericSet(casualtyStacks.map((row) => Number(row.stack_id)), plannedStackIds), 'casualty stack identiteti se ne poklapaju sa planom');
  assertCondition(Number(occupiedIds.count) === 0, 'jedan originalni stack ID je ponovo zauzet');
}

async function validateTerritory(database) {
  const territories = await database.all(
    `SELECT id, territories FROM simulation_states WHERE id IN (?, ?) ORDER BY id;`,
    [TARGET.gainingStateId, TARGET.losingStateId]
  );
  const byId = new Map(territories.map((row) => [Number(row.id), Number(row.territories)]));
  assertCondition(byId.get(TARGET.gainingStateId) === TARGET.expectedGainingTerritory, 'teritorija Srbije je promenjena posle analiziranog rezultata');
  assertCondition(byId.get(TARGET.losingStateId) === TARGET.expectedLosingTerritory, 'teritorija Hrvatske je promenjena posle analiziranog rezultata');
}

async function runPreflight(database) {
  const appliedMigration = await findAppliedMigration(database);

  if (appliedMigration) {
    return { appliedMigration, baseline: null };
  }

  await validateBattle(database);
  await validateRestorePlan(database);
  await validateTerritory(database);
  const integrityViolations = await database.all('PRAGMA foreign_key_check;');
  assertCondition(integrityViolations.length === 0, 'baza vec ima foreign-key greske');
  return { appliedMigration: null, baseline: await readBaseline(database) };
}

export { assertCondition, findAppliedMigration, runPreflight };
