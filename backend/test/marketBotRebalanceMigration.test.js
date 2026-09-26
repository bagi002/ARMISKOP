import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { all, run, createSimulation, createState, createArmyWithUnit, strongTank, removeTemporaryDatabase } from './warBattleTestHarness.js';
import { migrateMarketBotRebalance } from '../scripts/marketBotRebalance/run.js';
import { runSimulationMarketBot } from '../src/repositories/simulationMarketBotMaintenanceRepository.js';
import { refreshSimulationMarketBotOffer } from '../src/repositories/simulationMarketBotRefreshRepository.js';
import { protectedSnapshot } from '../scripts/marketBotRebalance/audit.js';
import { hasOfferDeficit } from '../src/repositories/simulationMarketBotOfferPolicy.js';
import { listActiveMarketBotWeapons } from '../src/repositories/simulationMarketBotWeaponRepository.js';
import { marketBotCategoryKeys } from '../src/models/marketBotCatalogModel.js';

test.after(removeTemporaryDatabase);
test('osvezavanje i migracija cuvaju istoriju i ostale podatke; rollback, backup i idempotentnost', async () => {
  const id = await createSimulation('Rebalans test');
  await run('UPDATE simulations SET current_year=1988 WHERE id=?', [id]);
  const state = await createState(id, 'Drzava', 100);
  await createArmyWithUnit(id, state, 'Armija', 'Jedinica', [strongTank]);
  await run('INSERT INTO simulation_market_bot_settings(simulation_id,is_enabled) VALUES (?,1)', [id]);
  await runSimulationMarketBot(id, 1988, 1);
  await run(`INSERT INTO simulation_market_weapons
    (simulation_id,name,category,attack,defense,health,price,listed_year,listed_month,listing_source)
    VALUES (?,'Rucni','tanks',40,50,150,5350,1988,1,'manual')`, [id]);
  const original = await all('SELECT * FROM simulation_market_weapons ORDER BY id');
  const protectedBefore = await protectedSnapshot({ all });
  const preview = await migrateMarketBotRebalance(process.env.ARMISKOP_DB_PATH);
  assert.equal(preview.preview, true);
  assert.deepEqual(await all('SELECT * FROM simulation_market_weapons ORDER BY id'), original);
  await run(`CREATE TRIGGER reject_rebalance BEFORE INSERT ON simulation_market_weapons
    BEGIN SELECT RAISE(ABORT, 'test rollback'); END`);
  await assert.rejects(migrateMarketBotRebalance(process.env.ARMISKOP_DB_PATH, { apply: true }), /test rollback/);
  assert.deepEqual(await all('SELECT * FROM simulation_market_weapons ORDER BY id'), original);
  await run('DROP TRIGGER reject_rebalance');
  const result = await migrateMarketBotRebalance(process.env.ARMISKOP_DB_PATH, { apply: true });
  assert.ok((await fs.stat(result.backupPath)).size > 0);
  assert.ok(result.simulations[0].added > 0);
  assert.deepEqual(await protectedSnapshot({ all }), protectedBefore);
  const count = (await all('SELECT COUNT(*) AS n FROM simulation_market_weapons'))[0].n;
  assert.equal((await migrateMarketBotRebalance(process.env.ARMISKOP_DB_PATH, { apply: true })).alreadyApplied, true);
  assert.equal((await all('SELECT COUNT(*) AS n FROM simulation_market_weapons'))[0].n, count);
  await refreshSimulationMarketBotOffer(id);
  assert.deepEqual(await protectedSnapshot({ all }), protectedBefore);
  for (let offset = 1; offset <= 60; offset++) {
    await runSimulationMarketBot(id, 1988 + Math.floor(offset / 12), offset % 12 + 1);
  }
  const weapons = await listActiveMarketBotWeapons(id);
  for (const category of marketBotCategoryKeys) {
    const items = weapons.filter((weapon) => weapon.category === category);
    assert.equal(hasOfferDeficit(items, category, 1993), false);
    assert.equal(new Set(items.map((weapon) => weapon.familyKey ?? weapon.name)).size, items.length);
    assert.ok(items.length < 10);
  }
});
