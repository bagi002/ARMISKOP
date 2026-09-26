import assert from 'node:assert/strict';
import { resolveWeaponPrice } from '../../src/models/weaponPricingPolicy.js';

async function protectedSnapshot(db) {
  const tables = await db.all(`SELECT name FROM sqlite_master WHERE type='table'
    AND name NOT LIKE 'sqlite_%' AND name NOT IN
    ('simulation_market_weapons','simulation_market_bot_settings','market_bot_rebalance_migrations') ORDER BY name`);
  const snapshot = {};
  for (const { name } of tables) {
    const quoted = '"' + name.replaceAll('"', '""') + '"';
    snapshot[name] = (await db.all(`SELECT * FROM ${quoted}`)).map(JSON.stringify).sort();
  }
  return snapshot;
}

async function verifyRebalance(db, before, plans, protectedBefore) {
  assert.deepEqual(await protectedSnapshot(db), protectedBefore, 'Izmenjeni podaci van marketa');
  const expected = new Map(plans.flatMap((plan) => plan.withdrawals.map((row) => [row.id, { ...row, plan }])));
  for (const original of before) {
    const current = await db.get('SELECT * FROM simulation_market_weapons WHERE id=?', [original.id]);
    const action = expected.get(original.id);
    assert.deepEqual(current, action ? { ...original, is_withdrawn: 1, withdrawn_year: action.plan.year,
      withdrawn_month: action.plan.month, withdrawal_reason: action.reason } : original);
  }
  const oldIds = new Set(before.map((row) => row.id));
  const inserted = (await db.all('SELECT * FROM simulation_market_weapons')).filter((row) => !oldIds.has(row.id));
  assert.equal(inserted.length, plans.reduce((count, plan) => count + plan.releases.length, 0));
  for (const plan of plans) {
    const stored = inserted.filter((row) => row.simulation_id === plan.simulationId);
    assert.equal(stored.length, plan.releases.length);
    for (const weapon of plan.releases) {
      assert.equal(weapon.price, resolveWeaponPrice(weapon));
      assert.ok(weapon.introducedYear <= plan.year);
      const row = stored.find((item) => item.bot_family_key === weapon.familyKey);
      assert.ok(row);
      for (const key of ['name', 'category', 'attack', 'defense', 'health', 'price']) assert.equal(row[key], weapon[key]);
      assert.equal(row.bot_version_index, weapon.versionIndex);
      assert.equal(row.sold_copies, 0);
      assert.equal(row.listed_year, plan.year);
      assert.equal(row.listed_month, plan.month);
    }
  }
  assert.deepEqual(await db.all('PRAGMA foreign_key_check'), []);
  const integrity = await db.get('PRAGMA integrity_check');
  assert.equal(Object.values(integrity)[0], 'ok');
}
export { protectedSnapshot, verifyRebalance };
