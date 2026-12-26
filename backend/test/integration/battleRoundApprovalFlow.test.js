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
} from '../helpers/warBattleTestHarness.js';
import {
  executeSimulationNextTurnRecord,
  getNextTurnBattlePreviewRecord,
  prepareBattle,
  readStackQuantity,
  readTurnNumber,
  toApproval
} from '../helpers/battleRoundApprovalHelpers.js';

const { buildNextTurnPayload, createApprovalDraft, stepFrontPercent, stepLossPercent } = await import(
  '../../../frontend/src/utils/battleRoundApprovalUi.js'
);

test('nevalidna korekcija ponistava ceo potez', async () => {
  const { scenario, proposal } = await prepareBattle();
  const defenderLine = proposal.defender.lossLines[0];

  await assert.rejects(
    () =>
      executeSimulationNextTurnRecord(scenario.simulationId, {
        battleRounds: [
          toApproval(proposal, {
            defenderLosses: [{ stackId: defenderLine.stackId, lostQuantity: defenderLine.availableQuantity + 1 }]
          })
        ]
      }),
    (error) => error.code === 'round_loss_out_of_range'
  );
  await assert.rejects(
    () =>
      executeSimulationNextTurnRecord(scenario.simulationId, {
        battleRounds: [toApproval(proposal, { frontPositionAfter: proposal.targetTerritory + 1 })]
      }),
    (error) => error.code === 'round_front_out_of_range'
  );

  assert.equal(await readTurnNumber(scenario.simulationId), 0);
  assert.equal(await readStackQuantity(defenderLine.stackId), defenderLine.availableQuantity);
});

test('predlog zastareva kada se stanje bitke promeni pre odobrenja', async () => {
  const { scenario, proposal } = await prepareBattle();
  const reserveGroup = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name) VALUES (?, ?, NULL, 'unit', 'Rezerva');",
    [scenario.simulationId, scenario.attackerForce.armyId]
  );
  await run(
    `
      INSERT INTO simulation_army_weapon_stacks
        (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year)
      VALUES (?, ?, ?, 'Tenk rezerve', 'tanks', 45, 35, 90, 1000, 4, 1950);
    `,
    [scenario.simulationId, scenario.attackerForce.armyId, Number(reserveGroup.lastID)]
  );
  await addBattleReinforcementRecords(scenario.simulationId, scenario.warId, proposal.battleId, {
    side: 'attacker',
    groupIds: [Number(reserveGroup.lastID)]
  });

  await assert.rejects(
    () => executeSimulationNextTurnRecord(scenario.simulationId, { battleRounds: [toApproval(proposal)] }),
    (error) => error.code === 'battle_round_stale'
  );
  assert.equal(await readTurnNumber(scenario.simulationId), 0);
});

test('bez aktivnih bitaka sledeci potez ne trazi odobrenje', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const preview = await getNextTurnBattlePreviewRecord(scenario.simulationId);

  assert.equal(preview.battles.length, 0);
  await executeSimulationNextTurnRecord(scenario.simulationId, {});
  assert.equal(await readTurnNumber(scenario.simulationId), 1);
});

test('detalj bitke poredi snage uzivo, a posle zavrsetka iz poslednjeg kruga', async () => {
  const { scenario, proposal } = await prepareBattle();
  const activeDetail = await getBattleDetailRecord(scenario.simulationId, scenario.warId, proposal.battleId);

  assert.equal(activeDetail.strengthComparison.source, 'live');
  assert.equal(activeDetail.strengthComparison.ground.attacker.fund, proposal.attacker.nominalGroundPoints);
  assert.equal(activeDetail.strengthComparison.push.estimatedFrontShift, undefined, 'REQ-SW-840: bez procjene pomeraja');

  const defenderLine = proposal.defender.lossLines[0];
  await executeSimulationNextTurnRecord(scenario.simulationId, {
    battleRounds: [
      toApproval(proposal, { defenderLosses: [{ stackId: defenderLine.stackId, lostQuantity: defenderLine.availableQuantity }] })
    ]
  });

  const completedDetail = await getBattleDetailRecord(scenario.simulationId, scenario.warId, proposal.battleId);

  assert.equal(completedDetail.battle.status, 'completed');
  assert.equal(completedDetail.strengthComparison.source, 'last_round');
  assert.equal(completedDetail.strengthComparison.ground.defender.fund, proposal.defender.groundPoints);
});

test('procentualna korekcija iz prozora se primenjuje kroz stvarni obracun', async () => {
  const { scenario, preview, proposal } = await prepareBattle();
  const defenderLine = proposal.defender.lossLines[0];
  let draft = createApprovalDraft(preview.battles);
  draft = stepLossPercent(draft, proposal, 'defender', defenderLine.category, -50);
  draft = stepFrontPercent(draft, proposal, -50);

  await executeSimulationNextTurnRecord(scenario.simulationId, buildNextTurnPayload(preview.battles, draft));

  const expectedLoss = Math.round(defenderLine.proposedLostQuantity * 0.5);
  const expectedFront = Math.round(proposal.proposedFrontShift * 0.5);
  const [battleRow] = await all('SELECT front_position FROM simulation_battles WHERE id = ?;', [proposal.battleId]);

  assert.equal(await readStackQuantity(defenderLine.stackId), defenderLine.availableQuantity - expectedLoss);
  assert.equal(Number(battleRow.front_position), expectedFront);
});

test.after(removeTemporaryDatabase);
