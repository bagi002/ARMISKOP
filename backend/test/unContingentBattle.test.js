import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addBattleReinforcementRecords,
  all,
  buildWarScenario,
  createArmyWithUnit,
  createStandardBattle,
  executeSimulationNextTurn,
  getBattleDetailRecord,
  getWarDetailRecord,
  removeTemporaryDatabase,
  strongTank,
  weakTank
} from './warBattleTestHarness.js';

const peacekeeperTank = { name: 'UN tenk', category: 'tanks', attack: 60, defense: 50, health: 100, quantity: 4 };

async function findUnStateId(simulationId) {
  const [row] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 1;', [simulationId]);
  return Number(row.id);
}

async function buildUnScenario() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const unStateId = await findUnStateId(scenario.simulationId);
  const firstUnForce = await createArmyWithUnit(scenario.simulationId, unStateId, 'UN mirovne snage', 'Plavi slemovi', [
    peacekeeperTank
  ]);
  const secondUnForce = await createArmyWithUnit(scenario.simulationId, unStateId, 'UN rezerva', 'Drugi kontingent', [
    peacekeeperTank
  ]);

  return { ...scenario, unStateId, firstUnForce, secondUnForce };
}

async function lastBattleId() {
  return (await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1;'))[0].id;
}

test('detalj rata nudi UN vojske kao pomocne snage, a UN ne postaje ucesnik rata', async () => {
  const scenario = await buildUnScenario();
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  const unForce = detail.forces.find((force) => force.isUnContingent);

  assert.ok(unForce, 'UN snage moraju biti ponudjene');
  assert.equal(unForce.participantId, null);
  assert.equal(unForce.armies.length, 2);
  assert.ok(![...detail.sides.A.participants, ...detail.sides.B.participants].some((p) => p.stateId === scenario.unStateId));
});

test('UN jedinice mogu podrzati odbranu i trpe gubitke kao UN kontingent', async () => {
  const scenario = await buildUnScenario();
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
    'gubici strane su zbir gubitaka ucesnika i UN kontingenta'
  );
});

test('UN jedinice mogu podrzati i napadaca', async () => {
  const scenario = await buildUnScenario();
  await createStandardBattle(scenario, {
    attackerGroupIds: [scenario.attackerForce.groupId, scenario.firstUnForce.groupId]
  });

  const battle = await getBattleDetailRecord(scenario.simulationId, scenario.warId, await lastBattleId());

  assert.equal(battle.battle.unContingentSide, 'attacker');
});

test('UN u jednoj bitci ne moze slati jedinice obema stranama', async () => {
  const scenario = await buildUnScenario();

  await assert.rejects(
    () =>
      createStandardBattle(scenario, {
        attackerGroupIds: [scenario.attackerForce.groupId, scenario.firstUnForce.groupId],
        defenderGroupIds: [scenario.defenderForce.groupId, scenario.secondUnForce.groupId]
      }),
    (error) => error.code === 'un_contingent_both_sides'
  );

  await createStandardBattle(scenario, {
    attackerGroupIds: [scenario.attackerForce.groupId, scenario.firstUnForce.groupId]
  });
  const battleId = await lastBattleId();

  await assert.rejects(
    () =>
      addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
        side: 'defender',
        groupIds: [scenario.secondUnForce.groupId]
      }),
    (error) => error.code === 'un_contingent_opposite_side'
  );

  const reinforced = await addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
    side: 'attacker',
    groupIds: [scenario.secondUnForce.groupId]
  });

  assert.equal(reinforced.attacker.engagements.filter((engagement) => engagement.isUnContingent).length, 2);
});

test.after(removeTemporaryDatabase);
