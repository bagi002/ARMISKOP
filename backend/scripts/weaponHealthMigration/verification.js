import { ACTIVE_WEAPON_HEALTH_MULTIPLIER } from '../../src/models/weaponHealthBalancePolicy.js';
import { MIGRATION_ID, RESTORED_STACKS, TARGET } from './restoreBattle12Plan.js';
import { assertCondition } from './preflight.js';

function nearlyEqual(left, right, epsilon = 1e-6) {
  return Math.abs(Number(left) - Number(right)) <= epsilon * Math.max(1, Math.abs(Number(right)));
}

async function verifyBattle(database) {
  const battle = await database.get('SELECT * FROM simulation_battles WHERE id = ?;', [TARGET.battleId]);
  assertCondition(battle.status === 'active', 'obnovljena bitka nije aktivna');
  assertCondition(Number(battle.front_position) === 0, 'front obnovljene bitke nije na nuli');
  assertCondition(Number(battle.rounds_played) === 0, 'obnovljena bitka i dalje ima odigrane krugove');
  assertCondition(battle.end_turn_number === null && battle.completion_reason === null, 'podaci zavrsetka bitke nisu ocisceni');
  assertCondition(Number(battle.territory_transfer) === 0, 'prenos teritorije bitke nije ponisten');

  const counts = await database.get(
    `SELECT
       (SELECT COUNT(*) FROM simulation_battle_rounds WHERE battle_id = ?) round_count,
       (SELECT COUNT(*) FROM simulation_battle_casualties WHERE battle_id = ?) casualty_count,
       (SELECT COUNT(*) FROM simulation_battle_engagements WHERE battle_id = ? AND status = 'active') active_engagements,
       (SELECT COUNT(*) FROM simulation_battle_engagement_stacks WHERE battle_id = ? AND stack_id IS NOT NULL) linked_snapshots;`,
    Array(4).fill(TARGET.battleId)
  );
  assertCondition(Number(counts.round_count) === 0, 'zapisi krugova nisu uklonjeni');
  assertCondition(Number(counts.casualty_count) === 0, 'zapisi gubitaka nisu uklonjeni');
  assertCondition(Number(counts.active_engagements) === TARGET.expectedEngagementCount, 'angazovanja nisu ponovo aktivirana');
  assertCondition(Number(counts.linked_snapshots) === TARGET.expectedSnapshotCount, 'svi snapshotovi nisu povezani sa stackovima');

  const mismatches = await database.get(
    `SELECT COUNT(*) count
     FROM simulation_battle_engagement_stacks es
     JOIN simulation_army_weapon_stacks s ON s.id = es.stack_id
     WHERE es.battle_id = ? AND (
       ABS(s.attack - es.attack) > 0.000001 OR
       ABS(s.defense - es.defense) > 0.000001 OR
       ABS(s.health - es.health) > 0.000001 OR
       s.quantity <> es.initial_quantity
     );`,
    [TARGET.battleId]
  );
  assertCondition(Number(mismatches.count) === 0, 'zivi stackovi se ne poklapaju sa dupliranim pre-battle snapshotom');
}

async function verifyTerritory(database) {
  const territories = await database.all(
    'SELECT id, territories FROM simulation_states WHERE id IN (?, ?);',
    [TARGET.gainingStateId, TARGET.losingStateId]
  );
  const byId = new Map(territories.map((row) => [Number(row.id), Number(row.territories)]));
  assertCondition(
    byId.get(TARGET.gainingStateId) === TARGET.expectedGainingTerritory - TARGET.transferredTerritory,
    'teritorija Srbije nije vracena na stanje pre bitke'
  );
  assertCondition(
    byId.get(TARGET.losingStateId) === TARGET.expectedLosingTerritory + TARGET.transferredTerritory,
    'teritorija Hrvatske nije vracena na stanje pre bitke'
  );
}

async function verifyHealthAndRows(database, baseline) {
  const [army, market, restored] = await Promise.all([
    database.get(
      `SELECT COUNT(*) row_count, COALESCE(SUM(quantity), 0) quantity,
              COALESCE(SUM(health * quantity), 0) weighted_health
       FROM simulation_army_weapon_stacks;`
    ),
    database.get('SELECT COUNT(*) row_count, COALESCE(SUM(health), 0) health FROM simulation_market_weapons;'),
    database.get(
      `SELECT COUNT(*) row_count, COALESCE(SUM(quantity), 0) quantity
       FROM simulation_army_weapon_stacks
       WHERE id IN (${RESTORED_STACKS.map(() => '?').join(', ')});`,
      RESTORED_STACKS.map((entry) => entry.stackId)
    )
  ]);

  assertCondition(Number(restored.row_count) === RESTORED_STACKS.length, 'nisu vracena sva 24 obrisana stacka');
  assertCondition(Number(restored.quantity) === Number(baseline.restore.quantity), 'vracena kolicina naoruzanja nije ocekivana');
  assertCondition(Number(army.row_count) === Number(baseline.army.row_count) + RESTORED_STACKS.length, 'ukupan broj army stackova nije ocekivan');
  assertCondition(Number(army.quantity) === Number(baseline.army.quantity) + Number(baseline.restore.quantity), 'ukupna kolicina army naoruzanja nije ocekivana');
  assertCondition(Number(market.row_count) === Number(baseline.market.row_count), 'broj market stavki je promenjen');
  assertCondition(nearlyEqual(market.health, Number(baseline.market.health) * ACTIVE_WEAPON_HEALTH_MULTIPLIER), 'market HELTH nije tacno udvostrucen');
  return { army, market, restored };
}

async function verifyDatabase(database, baseline) {
  await verifyBattle(database);
  await verifyTerritory(database);
  const totals = await verifyHealthAndRows(database, baseline);
  const migration = await database.get('SELECT * FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID]);
  assertCondition(Boolean(migration), 'audit marker migracije nije sacuvan');
  const foreignKeyErrors = await database.all('PRAGMA foreign_key_check;');
  const integrity = await database.get('PRAGMA quick_check;');
  assertCondition(foreignKeyErrors.length === 0, 'foreign-key provera posle migracije nije prosla');
  assertCondition(integrity.quick_check === 'ok', 'SQLite quick_check posle migracije nije prosao');
  return { migration, totals };
}

export { verifyDatabase };
