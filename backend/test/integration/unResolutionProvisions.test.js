import assert from 'node:assert/strict';
import test from 'node:test';
import { all, buildWarScenario, createState, removeTemporaryDatabase, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

const { createUnResolutionRecord, voteUnResolutionRecord } = await import('../../src/services/simulationUnService.js');
const { readUnResolutions } = await import('../../src/repositories/simulationUnResolutionReadRepository.js');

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

async function adopt(scenario, payload) {
  await createUnResolutionRecord(scenario.simulationId, {
    title: 'Rezolucija', description: 'Test', proposerStateId: scenario.attackerStateId, ...payload
  });
  const [row] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [scenario.simulationId]);
  await voteUnResolutionRecord(scenario.simulationId, row.id, { voterStateId: scenario.defenderStateId, vote: 'yes' });
  const [resolution] = await all('SELECT * FROM simulation_un_resolutions WHERE id = ?;', [row.id]);
  return resolution;
}

test('jedna rezolucija nosi UN taksu, ekonomsku pomoc i zabranu ulaska u rat', async () => {
  const scenario = await unScenario();
  const resolution = await adopt(scenario, {
    rules: [{ kind: 'restriction', type: 'un_tax', amount: 2 }],
    measures: [
      { measureType: 'economic_aid', stateIds: [scenario.thirdStateId], amountPerState: 400, installmentCount: 2 },
      { measureType: 'war_neutrality', stateIds: [scenario.thirdStateId], warId: scenario.warId }
    ]
  });

  const rules = await all('SELECT rule_type FROM simulation_un_resolution_rules WHERE resolution_id = ?;', [resolution.id]);
  const measures = await all('SELECT measure_type FROM simulation_un_resolution_measures WHERE resolution_id = ? ORDER BY id;', [resolution.id]);
  assert.equal(resolution.status, 'adopted');
  assert.deepEqual(rules.map((rule) => rule.rule_type), ['un_tax']);
  assert.deepEqual(measures.map((measure) => measure.measure_type), ['economic_aid', 'war_neutrality']);
  const read = (await readUnResolutions(scenario.simulationId, new Set())).find((entry) => entry.id === resolution.id);
  assert.deepEqual(read.provisionTypes, ['rules', 'economic_aid', 'war_neutrality']);
  assert.equal(read.resolutionKind, 'new');
});

test('izmena jednom rezolucijom gasi vise ranijih, a odbijena ih ne menja', async () => {
  const scenario = await unScenario();
  const first = await adopt(scenario, { rules: [{ kind: 'restriction', type: 'market_embargo' }] });
  const second = await adopt(scenario, { measures: [{ measureType: 'arms_trade_embargo', stateIds: [scenario.thirdStateId] }] });

  await createUnResolutionRecord(scenario.simulationId, {
    title: 'Objedinjena pravila', description: 'Test', proposerStateId: scenario.attackerStateId,
    resolutionKind: 'amendment', supersedesResolutionIds: [first.id, second.id], rules: [{ kind: 'restriction', type: 'un_tax', amount: 1 }]
  });
  await assert.rejects(
    () => createUnResolutionRecord(scenario.simulationId, {
      title: 'Paralelno ukidanje', description: 'Test', proposerStateId: scenario.attackerStateId,
      resolutionKind: 'repeal', supersedesResolutionIds: [second.id]
    }),
    /otvoreno glasanje/
  );
  const [amendment] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [scenario.simulationId]);
  await voteUnResolutionRecord(scenario.simulationId, amendment.id, { voterStateId: scenario.defenderStateId, vote: 'yes' });

  const revoked = await all('SELECT id, is_revoked, revoked_by_resolution_id FROM simulation_un_resolutions WHERE id IN (?, ?) ORDER BY id;', [first.id, second.id]);
  assert.deepEqual(revoked.map((row) => [row.is_revoked, row.revoked_by_resolution_id]), [[1, amendment.id], [1, amendment.id]]);
  const read = (await readUnResolutions(scenario.simulationId, new Set())).find((entry) => entry.id === amendment.id);
  assert.equal(read.resolutionKind, 'amendment');
  assert.deepEqual(read.supersedes.map((entry) => entry.resolutionId), [first.id, second.id]);
  assert.equal(read.isEnforced, true);
});

test.after(removeTemporaryDatabase);
