import assert from 'node:assert/strict';
import test from 'node:test';
import { addBattleReinforcementRecords, createStandardBattle, removeTemporaryDatabase } from '../helpers/warBattleTestHarness.js';
import { buildUnScenario, grantUnMandate, recordPactBreach, lastBattleId } from '../helpers/unContingentTestHarness.js';

test('napadacki mandat trazi evidentiranu tesku povredu, a odbrambeni mandat ne dozvoljava napad (REQ-SW-782/783)', async () => {
  const scenario = await buildUnScenario();
  await assert.rejects(() => grantUnMandate(scenario, 'A', 'full_support'), /traži tešku povredu/);
  await assert.rejects(() => grantUnMandate(scenario, 'A', 'restore_territory'), /traži tešku povredu/);

  const mandate = await grantUnMandate(scenario, 'A');
  assert.equal(mandate.status, 'adopted');
  await assert.rejects(
    () => createStandardBattle(scenario, {
      attackerGroupIds: [scenario.attackerForce.groupId, scenario.firstUnForce.groupId]
    }),
    (error) => error.code === 'un_mandate_defensive_only'
  );
  await createStandardBattle(scenario, {});
  await assert.rejects(
    async () => addBattleReinforcementRecords(scenario.simulationId, scenario.warId, await lastBattleId(), {
      side: 'attacker',
      groupIds: [scenario.firstUnForce.groupId]
    }),
    (error) => error.code === 'un_mandate_defensive_only'
  );
});

test('rat za nezavisnost: UN ne staje na stranu maticne drzave ni uz tesku povredu, a otcijepljenu smije braniti (REQ-SW-782)', async () => {
  const scenario = await buildUnScenario();
  const { run } = await import('../../src/config/database.js');
  await run(
    `INSERT INTO simulation_independence_crises (simulation_id, confederation_state_id, republic_state_id, declared_turn, status, war_id)
     VALUES (?, ?, ?, 0, 'war', ?);`,
    [scenario.simulationId, scenario.attackerStateId, scenario.defenderStateId, scenario.warId]
  );
  await recordPactBreach(scenario, scenario.defenderStateId, scenario.attackerStateId);

  const { getSimulationUnSnapshot } = await import('../../src/repositories/simulationUnReadRepository.js');
  const [option] = (await getSimulationUnSnapshot(scenario.simulationId)).mandateWarOptions;
  assert.equal(option.parentSide, 'A');
  assert.equal(option.violations.B[0].stateId, scenario.defenderStateId);

  await assert.rejects(() => grantUnMandate(scenario, 'A'), /ne staje na stranu države/);
  await assert.rejects(() => grantUnMandate(scenario, 'A', 'full_support'), /ne staje na stranu države/);
  await assert.rejects(() => grantUnMandate(scenario, 'B', 'full_support'), /traži tešku povredu/);
  assert.equal((await grantUnMandate(scenario, 'B')).status, 'adopted');
});

test.after(removeTemporaryDatabase);
