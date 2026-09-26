import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addBattleReinforcementRecords,
  all,
  buildWarScenario,
  getBattleDetailRecord,
  removeTemporaryDatabase,
  run,
  strongTank,
  weakTank
} from './warBattleTestHarness.js';
import {
  executeSimulationNextTurnRecord,
  getNextTurnBattlePreviewRecord,
  prepareBattle,
  readStackQuantity,
  readTurnNumber,
  toApproval
} from './battleRoundApprovalHelpers.js';

test('predlog kruga se racuna bez ikakvog upisa u bazu', async () => {
  const { scenario, preview, proposal } = await prepareBattle();

  assert.equal(preview.battles.length, 1);
  assert.equal(proposal.strengthComparison.source, 'live');
  assert.equal(proposal.strengthComparison.ground.attacker.fund, proposal.attacker.groundPoints);
  assert.ok(proposal.strengthComparison.ground.attacker.health > 0, 'predlog nosi HELTH po domenu');
  assert.ok(proposal.defender.lossLines.some((line) => line.proposedLostQuantity > 0));
  assert.ok(proposal.proposedFrontPositionAfter > 0);
  assert.equal(await readTurnNumber(scenario.simulationId), 0);
  assert.equal((await all('SELECT id FROM simulation_battle_rounds WHERE battle_id = ?;', [proposal.battleId])).length, 0);
});

test('sledeci potez sa aktivnom bitkom bez odobrenja se odbija', async () => {
  const { scenario } = await prepareBattle();

  await assert.rejects(
    () => executeSimulationNextTurnRecord(scenario.simulationId, {}),
    (error) => error.code === 'battle_round_approval_required'
  );
  assert.equal(await readTurnNumber(scenario.simulationId), 0);
});

test('odobren nepromenjen predlog primenjuje tacno predlozene gubitke i front', async () => {
  const { scenario, proposal } = await prepareBattle();
  const defenderLine = proposal.defender.lossLines[0];

  await executeSimulationNextTurnRecord(scenario.simulationId, { battleRounds: [toApproval(proposal)] });

  const [battleRow] = await all('SELECT front_position FROM simulation_battles WHERE id = ?;', [proposal.battleId]);
  const [roundRow] = await all('SELECT balance_snapshot FROM simulation_battle_rounds WHERE battle_id = ?;', [proposal.battleId]);

  assert.equal(Number(battleRow.front_position), proposal.proposedFrontPositionAfter);
  assert.equal(
    await readStackQuantity(defenderLine.stackId),
    defenderLine.availableQuantity - defenderLine.proposedLostQuantity
  );
  assert.equal(JSON.parse(roundRow.balance_snapshot).manuallyAdjusted, false);
});

test('korisnik moze korigovati gubitke i liniju fronta pre odobrenja', async () => {
  const { scenario, proposal } = await prepareBattle();
  const attackerLine = proposal.attacker.lossLines[0];
  const defenderLine = proposal.defender.lossLines[0];

  await executeSimulationNextTurnRecord(scenario.simulationId, {
    battleRounds: [
      toApproval(proposal, {
        frontPositionAfter: 3,
        attackerLosses: [{ stackId: attackerLine.stackId, lostQuantity: 2 }],
        defenderLosses: [{ stackId: defenderLine.stackId, lostQuantity: 1 }]
      })
    ]
  });

  const [battleRow] = await all('SELECT front_position FROM simulation_battles WHERE id = ?;', [proposal.battleId]);
  const casualties = await all('SELECT side, lost_quantity FROM simulation_battle_casualties WHERE battle_id = ?;', [
    proposal.battleId
  ]);
  const [roundRow] = await all('SELECT front_shift, balance_snapshot FROM simulation_battle_rounds WHERE battle_id = ?;', [
    proposal.battleId
  ]);

  assert.equal(Number(battleRow.front_position), 3);
  assert.equal(Number(roundRow.front_shift), 3);
  assert.equal(JSON.parse(roundRow.balance_snapshot).manuallyAdjusted, true);
  assert.equal(await readStackQuantity(attackerLine.stackId), attackerLine.availableQuantity - 2);
  assert.equal(await readStackQuantity(defenderLine.stackId), defenderLine.availableQuantity - 1);
  assert.deepEqual(
    casualties.map((row) => [row.side, Number(row.lost_quantity)]).sort(),
    [['attacker', 2], ['defender', 1]]
  );
});

test('korekcija koja unistava sve snage odbrane odmah zavrsava bitku', async () => {
  const { scenario, proposal } = await prepareBattle();
  const defenderLine = proposal.defender.lossLines[0];

  await executeSimulationNextTurnRecord(scenario.simulationId, {
    battleRounds: [
      toApproval(proposal, { defenderLosses: [{ stackId: defenderLine.stackId, lostQuantity: defenderLine.availableQuantity }] })
    ]
  });

  const [battleRow] = await all('SELECT status, completion_reason FROM simulation_battles WHERE id = ?;', [proposal.battleId]);

  assert.equal(battleRow.status, 'completed');
  assert.equal(battleRow.completion_reason, 'defender_forces_destroyed');
});

test.after(removeTemporaryDatabase);
