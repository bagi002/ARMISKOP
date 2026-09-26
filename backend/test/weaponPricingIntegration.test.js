import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { openMigrationDatabase } from '../scripts/weaponHealthMigration/sqliteMigrationDatabase.js';
import {
  all, run, createSimulation, createState, createArmyWithUnit
} from './warBattleTestHarness.js';
import { createSimulationMarketWeaponRecord, previewMarketWeaponPrice } from '../src/services/simulationMarketService.js';
import { createSimulationArmyWeaponStack } from '../src/repositories/simulationArmyStructureWeaponPurchaseRepository.js';
import { modernizeSimulationArmyWeaponStack } from '../src/repositories/simulationArmyStructureWeaponModernizationRepository.js';
import { applyTurnDegradationMutations } from '../src/repositories/simulationTurnDegradationRepository.js';
import { resolveModernizationQuote, resolveWeaponPrice } from '../src/models/weaponPricingPolicy.js';
import { migrateWeaponPricing } from '../scripts/weaponPricingMigration/runMigration.js';
import { PRICED_WEAPON_TABLES } from '../src/config/schemas/weaponPricingSchema.js';

const input = { name: 'Test tenk', category: 'tanks', attack: 80, defense: 90, health: 140 };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`);

async function setup() {
  const simulationId = await createSimulation('Pricing');
  const stateId = await createState(simulationId, 'State', 1000);
  const army = await createArmyWithUnit(simulationId, stateId, 'Army', 'Unit', []);
  await createSimulationMarketWeaponRecord(simulationId, { ...input, price: 1 });
  const [weapon] = await all('SELECT * FROM simulation_market_weapons WHERE simulation_id = ?;', [simulationId]);
  return { simulationId, stateId, ...army, weapon };
}

test('manual creation ignores supplied price; preview contains only price; purchase and partial modernization charge derived value', async () => {
  const { simulationId, stateId, armyId, groupId, weapon } = await setup();
  assert.deepEqual(previewMarketWeaponPrice(input), { price: 8000 });
  assert.equal(weapon.price, 8000);
  assert.throws(() => previewMarketWeaponPrice({ ...input, attack: 0 }));
  await createSimulationArmyWeaponStack(simulationId, armyId, { groupId, marketWeaponId: weapon.id, quantity: 3, modernizationLevel: 0 });
  let [stack] = await all('SELECT * FROM simulation_army_weapon_stacks WHERE army_id = ?;', [armyId]);
  await applyTurnDegradationMutations(simulationId, 1951);
  [stack] = await all('SELECT * FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
  assert.equal(stack.price, resolveWeaponPrice(stack));
  const quote = resolveModernizationQuote(stack);
  const army = await modernizeSimulationArmyWeaponStack(simulationId, armyId, stack.id, { name: 'Test MOD', quantity: 2 });
  const rows = await all('SELECT * FROM simulation_army_weapon_stacks WHERE army_id = ? ORDER BY modernization_level;', [armyId]);
  assert.deepEqual(rows.map((row) => row.quantity), [1, 2]);
  assert.equal(rows[1].price, quote.afterPrice);
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  close(state.starting_budget, 1000000 - 24000 - 2 * quote.unitCost);
  for (const row of army.weaponStacks) {
    close(row.modernizationUnitCost, resolveModernizationQuote(row).unitCost);
    close(row.totalPoints, (row.attack + row.defense + row.health) / 3 * row.quantity);
  }
  // Full upgrade merges into the existing identical modernized stack.
  await modernizeSimulationArmyWeaponStack(simulationId, armyId, rows[0].id, { name: 'Test MOD', quantity: 1 });
  const merged = await all('SELECT * FROM simulation_army_weapon_stacks WHERE army_id = ?;', [armyId]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].quantity, 3);
});

test('degradation reprices current stats in every age band; withdrawn listings retain their stats', async () => {
  const { simulationId, weapon } = await setup();
  for (const [year, factor] of [[1951, 0.975], [1961, 0.95], [1971, 0.9]]) {
    const [before] = await all('SELECT * FROM simulation_market_weapons WHERE id = ?;', [weapon.id]);
    await applyTurnDegradationMutations(simulationId, year);
    const [after] = await all('SELECT * FROM simulation_market_weapons WHERE id = ?;', [weapon.id]);
    close(after.attack, before.attack * factor);
    assert.equal(after.price, resolveWeaponPrice(after));
  }
  await run('UPDATE simulation_market_weapons SET is_withdrawn = 1 WHERE id = ?;', [weapon.id]);
  const [before] = await all('SELECT * FROM simulation_market_weapons WHERE id = ?;', [weapon.id]);
  await applyTurnDegradationMutations(simulationId, 1980);
  const [after] = await all('SELECT * FROM simulation_market_weapons WHERE id = ?;', [weapon.id]);
  assert.deepEqual(after, before);
  await run("UPDATE simulation_market_weapons SET category = 'aircraft', price = 1 WHERE id = ?;", [weapon.id]);
  const [changed] = await all('SELECT * FROM simulation_market_weapons WHERE id = ?;', [weapon.id]);
  assert.equal(changed.price, resolveWeaponPrice(changed));
});

test('UN modernization deducts treasury; insufficient budget changes neither equipment nor cash', async () => {
  const simulationId = await createSimulation('UN pricing');
  const [un] = await all('SELECT un_state_id FROM simulation_un_organizations WHERE simulation_id = ?;', [simulationId]);
  const { armyId } = await createArmyWithUnit(simulationId, un.un_state_id, 'UN Army', 'UN Unit', [{ ...input, quantity: 2 }]);
  const [stack] = await all('SELECT * FROM simulation_army_weapon_stacks WHERE army_id = ?;', [armyId]);
  await assert.rejects(modernizeSimulationArmyWeaponStack(simulationId, armyId, stack.id, { name: 'MOD', quantity: 1 }), /budzeta/);
  assert.deepEqual((await all('SELECT * FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]))[0], stack);
  await run('UPDATE simulation_states SET starting_budget = 10000 WHERE id = ?;', [un.un_state_id]);
  await modernizeSimulationArmyWeaponStack(simulationId, armyId, stack.id, { name: 'MOD', quantity: 1 });
  const [treasury] = await all('SELECT treasury_budget FROM simulation_un_organizations WHERE simulation_id = ?;', [simulationId]);
  close(treasury.treasury_budget, 10000 - resolveModernizationQuote(stack).unitCost);
});

test('migration backs up, reprices legacy records, preserves data and is idempotent', async () => {
  const [army] = await all('SELECT * FROM simulation_armies ORDER BY id LIMIT 1;');
  const holding = await run("INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name) VALUES (?, ?, 'holding', 'HQ');", [army.simulation_id, army.id]);
  await run('UPDATE simulation_army_groups SET parent_group_id = ? WHERE army_id = ? AND id != ?;', [holding.lastID, army.id, holding.lastID]);
  for (const table of PRICED_WEAPON_TABLES) {
    for (const suffix of ['insert', 'update']) await run(`DROP TRIGGER ${table}_derived_price_${suffix};`);
    await run(`UPDATE ${table} SET price = 123;`);
  }
  const path = process.env.ARMISKOP_DB_PATH;
  const preview = await migrateWeaponPricing(path);
  assert.equal(preview.status, 'preview');
  assert.ok(preview.prices.simulation_market_weapons.mismatches > 0);
  const result = await migrateWeaponPricing(path, { apply: true });
  assert.equal(result.status, 'applied');
  assert.ok(fs.statSync(result.backupPath).size > 0);
  for (const entry of Object.values(result.pricesAfter)) assert.equal(entry.mismatches, 0);
  assert.equal((await migrateWeaponPricing(path, { apply: true })).status, 'already_applied');
  const [metrics] = await all('SELECT g.points, a.points AS army_points, g.tank_count FROM simulation_army_groups g JOIN simulation_armies a ON a.id = g.army_id WHERE g.id = ?;', [holding.lastID]);
  assert.equal(metrics.points, metrics.army_points);
  assert.equal(metrics.tank_count, 3);

  // A failed integrity check must roll back repricing, metrics, triggers and marker.
  const brokenPath = `${path}.broken`;
  fs.copyFileSync(result.backupPath, brokenPath);
  let broken = openMigrationDatabase(brokenPath);
  await broken.run('UPDATE simulation_market_weapons SET simulation_id = -1 WHERE id = (SELECT MIN(id) FROM simulation_market_weapons);');
  await broken.close();
  await assert.rejects(migrateWeaponPricing(brokenPath, { apply: true }), /referencijalni/);
  broken = openMigrationDatabase(brokenPath);
  const legacy = await broken.get('SELECT price FROM simulation_market_weapons LIMIT 1;');
  assert.equal(legacy.price, 123);
  assert.equal((await broken.all("SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE '%derived_price%';")).length, 0);
  await broken.close();
});
