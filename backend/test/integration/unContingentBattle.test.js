import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addBattleReinforcementRecords,
  all,
  createStandardBattle,
  executeSimulationNextTurn,
  getBattleDetailRecord,
  getWarDetailRecord,
  removeTemporaryDatabase
} from '../helpers/warBattleTestHarness.js';
import { buildUnScenario, proposeUnResolution, grantUnMandate, grantOffensiveMandate, lastBattleId } from '../helpers/unContingentTestHarness.js';

test('bez mandata UN vojske nisu ponudjene i ne mogu uci u bitku', async () => {
  const scenario = await buildUnScenario();
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

  assert.equal(detail.forces.some((force) => force.isUnContingent), false);
  assert.equal(detail.unMandate, null);
  await assert.rejects(
    () => createStandardBattle(scenario, { defenderGroupIds: [scenario.defenderForce.groupId, scenario.firstUnForce.groupId] }),
    (error) => error.code === 'un_mandate_missing'
  );
});

test('usvojen mandat nudi UN vojske samo izabranoj strani, a UN ne postaje ucesnik rata', async () => {
  const scenario = await buildUnScenario();
  const mandate = await grantUnMandate(scenario, 'B');
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  const unForce = detail.forces.find((force) => force.isUnContingent);

  assert.equal(mandate.status, 'adopted');
  assert.ok(unForce, 'UN snage moraju biti ponuđene');
  assert.equal(unForce.mandateSide, 'B');
  assert.equal(unForce.participantId, null);
  assert.equal(unForce.armies.length, 2);
  assert.equal(detail.unMandate.side, 'B');
  assert.equal(detail.sides.B.unMandate.resolutionId, Number(mandate.id));
  assert.equal(detail.sides.A.unMandate, null);
  assert.ok(![...detail.sides.A.participants, ...detail.sides.B.participants].some((p) => p.stateId === scenario.unStateId));
});

test('UN jedinice sa mandatom za odbranu podrzavaju odbranu i trpe gubitke kao UN kontingent', async () => {
  const scenario = await buildUnScenario();
  await grantUnMandate(scenario, 'B');
  await createStandardBattle(scenario, {
    defenderGroupIds: [scenario.defenderForce.groupId, scenario.firstUnForce.groupId]
  });

  const battleId = await lastBattleId();
  const battle = await getBattleDetailRecord(scenario.simulationId, scenario.warId, battleId);
  const unEngagement = battle.defender.engagements.find((engagement) => engagement.isUnContingent);

  assert.equal(battle.battle.unContingentSide, 'defender');
  assert.equal(unEngagement.stateId, scenario.unStateId);
  assert.equal(unEngagement.participantId, scenario.defenderParticipantId);

  await executeSimulationNextTurn(scenario.simulationId);

  const warDetail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  const participantLosses = warDetail.sides.B.participants.reduce((total, participant) => total + participant.losses.quantity, 0);

  assert.equal(
    warDetail.sides.B.losses.quantity,
    participantLosses + warDetail.sides.B.unContingentLosses.quantity,
    'gubici strane su zbir gubitaka učesnika i UN kontingenta'
  );
});

test('mandat za napadaca dozvoljava samo napadacku stranu', async () => {
  const scenario = await buildUnScenario();
  await grantOffensiveMandate(scenario);

  await assert.rejects(
    () => createStandardBattle(scenario, { defenderGroupIds: [scenario.defenderForce.groupId, scenario.firstUnForce.groupId] }),
    (error) => error.code === 'un_mandate_missing'
  );

  await createStandardBattle(scenario, {
    attackerGroupIds: [scenario.attackerForce.groupId, scenario.firstUnForce.groupId]
  });
  const battle = await getBattleDetailRecord(scenario.simulationId, scenario.warId, await lastBattleId());

  assert.equal(battle.battle.unContingentSide, 'attacker');
});

test('novi mandat za drugu stranu gasi raniji, a UN i dalje ne moze pojacati suprotnu stranu iste bitke', async () => {
  const scenario = await buildUnScenario();
  const firstMandate = await grantOffensiveMandate(scenario);
  await createStandardBattle(scenario, {
    attackerGroupIds: [scenario.attackerForce.groupId, scenario.firstUnForce.groupId]
  });
  const battleId = await lastBattleId();

  await assert.rejects(() => grantUnMandate(scenario, 'A'), /već imaju mandat za ovu stranu/);

  const secondMandate = await grantUnMandate(scenario, 'B');
  const [revokedRow] = await all('SELECT is_revoked, revoked_by_resolution_id FROM simulation_un_resolutions WHERE id = ?;', [
    firstMandate.id
  ]);

  assert.equal(Number(revokedRow.is_revoked), 1);
  assert.equal(Number(revokedRow.revoked_by_resolution_id), Number(secondMandate.id));
  await assert.rejects(
    () => addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
      side: 'defender',
      groupIds: [scenario.secondUnForce.groupId]
    }),
    (error) => error.code === 'un_contingent_opposite_side'
  );
  await assert.rejects(
    () => addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
      side: 'attacker',
      groupIds: [scenario.secondUnForce.groupId]
    }),
    (error) => error.code === 'un_mandate_missing'
  );
});

test('ukidanje mandata rezolucijom o ukidanju povlaci dozvolu UN vojskama', async () => {
  const scenario = await buildUnScenario();
  const mandate = await grantUnMandate(scenario, 'B');
  await proposeUnResolution(scenario, { resolutionKind: 'repeal', supersedesResolutionIds: [Number(mandate.id)] });

  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

  assert.equal(detail.unMandate, null);
  assert.equal(detail.forces.some((force) => force.isUnContingent), false);
  await assert.rejects(
    () => proposeUnResolution(scenario, {
      resolutionKind: 'amendment', supersedesResolutionIds: [Number(mandate.id)], rules: [{ kind: 'restriction', type: 'market_embargo' }]
    }),
    /već prestala da važi/
  );
});

test('izmena mandata: nova rezolucija sa pravilima i taksom gasi raniji mandat', async () => {
  const scenario = await buildUnScenario();
  const mandate = await grantUnMandate(scenario, 'A');
  const amendment = await proposeUnResolution(scenario, {
    resolutionKind: 'amendment',
    supersedesResolutionIds: [Number(mandate.id)],
    rules: [{ kind: 'restriction', type: 'un_tax', amount: 2 }]
  });

  const [previous] = await all('SELECT is_revoked, revoked_by_resolution_id FROM simulation_un_resolutions WHERE id = ?;', [mandate.id]);
  assert.equal(amendment.status, 'adopted');
  assert.equal(previous.is_revoked, 1);
  assert.equal(previous.revoked_by_resolution_id, amendment.id);
  assert.equal((await getWarDetailRecord(scenario.simulationId, scenario.warId)).unMandate, null);
});

test.after(removeTemporaryDatabase);
