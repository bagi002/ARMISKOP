import assert from 'node:assert/strict';
import test from 'node:test';
import sqlite3 from 'sqlite3';
import { ensureUnRuleTargetSchema } from '../../src/config/schemas/unRuleTargetSchema.js';
import { all, buildWarScenario, createState, removeTemporaryDatabase, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

const { createUnResolutionRecord, voteUnResolutionRecord } = await import('../../src/services/simulationUnService.js');
const { readUnResolutions } = await import('../../src/repositories/simulationUnResolutionReadRepository.js');
const { resolveUnMemberPolicyState } = await import('../../src/repositories/simulationUnPolicyReadRepository.js');
const { normalizeUnRules } = await import('../../src/repositories/simulationUnRuleCatalog.js');
const { isRuleApplicableToState } = await import('../../src/repositories/simulationUnPolicyRules.js');

async function unScenario() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const thirdStateId = await createState(scenario.simulationId, 'Treca', 500);
  for (const stateId of [scenario.attackerStateId, scenario.defenderStateId, thirdStateId]) {
    await run('INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);', [
      scenario.simulationId,
      stateId
    ]);
  }
  return { ...scenario, thirdStateId };
}

async function adopt(scenario, rules) {
  await createUnResolutionRecord(scenario.simulationId, {
    title: 'Ciljana pravila', description: 'Test', proposerStateId: scenario.attackerStateId, rules
  });
  const [row] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [scenario.simulationId]);
  await voteUnResolutionRecord(scenario.simulationId, row.id, { voterStateId: scenario.defenderStateId, vote: 'yes' });
  return row.id;
}

test('svako pravilo ima sopstveni cilj; sankcija pogadja samo clanicu koja krsi svoju obavezu', async () => {
  const scenario = await unScenario();
  const target = (stateId) => ({ targetScope: 'state', targetStateId: stateId });
  const resolutionId = await adopt(scenario, [
    { kind: 'restriction', type: 'un_tax', amount: 2 },
    { kind: 'restriction', type: 'market_embargo', ...target(scenario.thirdStateId) },
    { kind: 'limit', type: 'army_points_limit', amount: 0, ...target(scenario.defenderStateId) },
    { kind: 'sanction', type: 'budget_fine', amount: 500, ...target(scenario.thirdStateId) }
  ]);

  const attacker = await resolveUnMemberPolicyState(scenario.simulationId, scenario.attackerStateId);
  const defender = await resolveUnMemberPolicyState(scenario.simulationId, scenario.defenderStateId);
  const third = await resolveUnMemberPolicyState(scenario.simulationId, scenario.thirdStateId);

  assert.deepEqual([attacker.policy.unTaxPercent, attacker.policy.marketPurchaseBan, attacker.policy.budgetFine], [2, false, 0]);
  assert.equal(attacker.limits.length, 0);
  assert.deepEqual([third.policy.unTaxPercent, third.policy.marketPurchaseBan, third.policy.budgetFine], [2, true, 0]);
  assert.equal(defender.limits.length, 1);
  assert.equal(defender.limits[0].isViolated, true);
  assert.equal(defender.policy.budgetFine, 500);

  const read = (await readUnResolutions(scenario.simulationId, new Set())).find((entry) => entry.id === resolutionId);
  assert.deepEqual(read.targetStateIds.sort(), [scenario.defenderStateId, scenario.thirdStateId].sort());
  const sanction = read.rules.find((rule) => rule.kind === 'sanction');
  assert.equal(sanction.targetScope, 'global');
  const embargo = read.rules.find((rule) => rule.type === 'market_embargo');
  assert.equal(embargo.targetStateName, 'Treca');
});

test('isto pravilo moze vaziti za vise clanica, ali samo jednom po clanici', () => {
  const embargoOn = (stateId) => ({ kind: 'restriction', type: 'market_embargo', targetScope: 'state', targetStateId: stateId });
  assert.equal(normalizeUnRules([embargoOn(3), embargoOn(4), embargoOn(3)]).length, 2);
  const taxOn = (stateId, amount) => ({ kind: 'restriction', type: 'un_tax', amount, targetScope: 'state', targetStateId: stateId });
  assert.deepEqual(normalizeUnRules([taxOn(3, 1), taxOn(3, 2)]).map((rule) => rule.amount), [1]);
  assert.equal(normalizeUnRules([taxOn(3, 1), { kind: 'restriction', type: 'un_tax', amount: 2 }]).length, 2);
  assert.throws(() => normalizeUnRules([{ kind: 'restriction', type: 'market_embargo', targetScope: 'state' }]), /izabranu članicu/);
});

test('pravilo bez cilja vazi za sve, ciljano samo za svoju clanicu', () => {
  assert.equal(isRuleApplicableToState({ kind: 'restriction' }, 5), true);
  assert.equal(isRuleApplicableToState({ kind: 'limit', targetScope: 'state', targetStateId: 4 }, 5), false);
  assert.equal(isRuleApplicableToState({ kind: 'limit', targetScope: 'state', targetStateId: 5 }, 5), true);
  assert.equal(isRuleApplicableToState({ kind: 'limit', targetScope: 'state', targetStateId: 4 }, null), true);
});

test('migracija prenosi cilj rezolucije na njena pravila osim sankcija', async () => {
  const database = new sqlite3.Database(':memory:');
  const memoryRun = (sql, params = []) => new Promise((resolve, reject) => database.run(sql, params, (error) => (error ? reject(error) : resolve())));
  const memoryAll = (sql, params = []) => new Promise((resolve, reject) => database.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows))));
  await memoryRun('CREATE TABLE simulations (id INTEGER PRIMARY KEY);');
  await memoryRun('CREATE TABLE simulation_un_resolutions (id INTEGER PRIMARY KEY, target_scope TEXT, target_state_id INTEGER);');
  await memoryRun(`CREATE TABLE simulation_un_resolution_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT, simulation_id INTEGER NOT NULL, resolution_id INTEGER NOT NULL, rule_kind TEXT NOT NULL,
    rule_type TEXT NOT NULL, category TEXT, amount REAL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (resolution_id, rule_kind, rule_type, category));`);
  await memoryRun("INSERT INTO simulation_un_resolutions VALUES (1, 'state', 7), (2, 'global', NULL);");
  await memoryRun(`INSERT INTO simulation_un_resolution_rules (simulation_id, resolution_id, rule_kind, rule_type, amount) VALUES
    (1, 1, 'limit', 'territory_limit', 3), (1, 1, 'sanction', 'budget_fine', 10), (1, 2, 'restriction', 'un_tax', 1);`);

  await ensureUnRuleTargetSchema(memoryRun, memoryAll);
  await ensureUnRuleTargetSchema(memoryRun, memoryAll);

  const rows = await memoryAll('SELECT rule_type, target_scope, target_state_id FROM simulation_un_resolution_rules ORDER BY id;');
  assert.deepEqual(rows.map((row) => [row.rule_type, row.target_scope, row.target_state_id]), [
    ['territory_limit', 'state', 7],
    ['budget_fine', 'global', null],
    ['un_tax', 'global', null]
  ]);
  database.close();
});

test.after(removeTemporaryDatabase);
