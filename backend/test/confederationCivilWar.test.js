import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all,
  createArmyWithUnit,
  createBattleRecord,
  createConfederation,
  createSimulation,
  createState,
  createWarRecord,
  executeSimulationNextTurn,
  getWarDetailRecord,
  removeTemporaryDatabase,
  strongTank,
  weakTank
} from './warBattleTestHarness.js';

async function buildFederationScenario() {
  const simulationId = await createSimulation(`SFRJ-${Date.now()}-${Math.random()}`);
  const serbiaId = await createState(simulationId, 'Srbija', 88346);
  const croatiaId = await createState(simulationId, 'Hrvatska', 56571);
  const sloveniaId = await createState(simulationId, 'Slovenija', 20261);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId, sloveniaId]);

  const federalArmy = await createArmyWithUnit(simulationId, federationId, 'JNA', 'Prvi korpus', [strongTank]);
  const slovenianArmy = await createArmyWithUnit(simulationId, sloveniaId, 'TO Slovenije', 'Prva brigada', [weakTank]);

  await createWarRecord(simulationId, {
    name: 'Rat u Sloveniji',
    sideAName: 'SFRJ',
    sideBName: 'Slovenija',
    sideAParticipantIds: [federationId],
    sideBParticipantIds: [sloveniaId]
  });

  const [warRow] = await all('SELECT id FROM simulation_wars ORDER BY id DESC LIMIT 1;');
  const detail = await getWarDetailRecord(simulationId, warRow.id);

  return {
    simulationId,
    warId: detail.war.id,
    serbiaId,
    croatiaId,
    sloveniaId,
    federationId,
    federalArmy,
    slovenianArmy,
    federationParticipantId: detail.sides.A.participants[0].id,
    sloveniaParticipantId: detail.sides.B.participants[0].id
  };
}

function battlePayload(scenario, overrides = {}) {
  return {
    name: 'Bitka za granicne prelaze',
    attackerParticipantId: scenario.federationParticipantId,
    defenderParticipantId: scenario.sloveniaParticipantId,
    attackerTerritorialStateId: scenario.serbiaId,
    targetTerritory: 500,
    backlineTerritory: 500,
    attackerGroupIds: [scenario.federalArmy.groupId],
    defenderGroupIds: [scenario.slovenianArmy.groupId],
    ...overrides
  };
}

async function playTurnsUntilWarEnds(scenario, maxTurns = 6) {
  for (let turn = 0; turn < maxTurns; turn += 1) {
    await executeSimulationNextTurn(scenario.simulationId);
    const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

    if (detail.war.status === 'completed') {
      return detail;
    }
  }

  return getWarDetailRecord(scenario.simulationId, scenario.warId);
}

test('konfederacija moze biti ucesnik rata protiv sopstvene clanice', async () => {
  const scenario = await buildFederationScenario();
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

  assert.equal(detail.sides.A.participants[0].stateName, 'SFRJ');
  assert.equal(detail.sides.A.participants[0].participantType, 'confederation');
  assert.equal(detail.sides.B.participants[0].stateName, 'Slovenija');
  assert.deepEqual(
    detail.confederationMembers[scenario.federationId].map((member) => member.name),
    ['Hrvatska', 'Slovenija', 'Srbija']
  );
});

test('konfederacija vodi bitku preko izabranog teritorijalnog nosioca', async () => {
  const scenario = await buildFederationScenario();
  const snapshot = await createBattleRecord(scenario.simulationId, scenario.warId, battlePayload(scenario));
  const [battle] = snapshot.activeBattles;

  assert.equal(battle.attackerStateName, 'SFRJ');
  assert.equal(battle.attackerTerritorialStateName, 'Srbija');
  assert.equal(battle.attackerIsDelegated, true);
  assert.equal(battle.defenderStateName, 'Slovenija');
  assert.equal(battle.defenderTerritorialStateName, 'Slovenija');
  assert.equal(battle.defenderIsDelegated, false);

  const serbiaAvailability = snapshot.territoryAvailability.find((entry) => entry.stateId === scenario.serbiaId);
  assert.equal(serbiaAvailability.reserved, 500, 'zaledje se rezervise na teritorijalnom nosiocu, ne na konfederaciji');

  const federationAvailability = snapshot.territoryAvailability.find((entry) => entry.stateId === scenario.federationId);
  assert.equal(federationAvailability.reserved, 0, 'konfederacija nema sopstvenu teritoriju za rezervaciju');
});

test('konfederacija ne sme koristiti teritoriju clanice koja ratuje protiv nje', async () => {
  const scenario = await buildFederationScenario();

  await assert.rejects(
    () => createBattleRecord(scenario.simulationId, scenario.warId, battlePayload(scenario, { attackerTerritorialStateId: scenario.sloveniaId })),
    /aktivan ucesnik suprotne strane rata/
  );
});

test('konfederacija bez izabranog nosioca i sa tudjom clanicom se odbija', async () => {
  const scenario = await buildFederationScenario();

  await assert.rejects(
    () => createBattleRecord(scenario.simulationId, scenario.warId, battlePayload(scenario, { attackerTerritorialStateId: undefined })),
    /mora se izabrati clanica/
  );

  const outsiderId = await createState(scenario.simulationId, 'Austrija', 83879);

  await assert.rejects(
    () => createBattleRecord(scenario.simulationId, scenario.warId, battlePayload(scenario, { attackerTerritorialStateId: outsiderId })),
    /nije clanica konfederacije/
  );
});

test('gradjanski rat prenosi teritoriju sa clanice na teritorijalnog nosioca konfederacije', async () => {
  const scenario = await buildFederationScenario();
  await createBattleRecord(
    scenario.simulationId,
    scenario.warId,
    battlePayload(scenario, { targetTerritory: 40, backlineTerritory: 40 })
  );

  const detail = await playTurnsUntilWarEnds(scenario);
  const [battle] = detail.completedBattles;

  assert.equal(battle.status, 'completed');
  assert.equal(battle.outcome, 'attacker_gain');
  assert.ok(battle.territoryTransfer > 0, 'JNA sa jacim snagama mora zauzeti teritoriju');

  const [serbia] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [scenario.serbiaId]);
  const [slovenia] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [scenario.sloveniaId]);
  const [federation] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [scenario.federationId]);

  assert.equal(Number(serbia.territories), 88346 + battle.territoryTransfer, 'osvojena teritorija ide nosiocu, ne konfederaciji');
  assert.equal(Number(slovenia.territories), 20261 - battle.territoryTransfer, 'clanica koja se otcepila gubi teritoriju');
  assert.equal(Number(federation.territories), 0, 'konfederacija i dalje nema sopstveni teritorijalni zapis');
  assert.equal(battle.completionReason, 'target_territory_taken');
  assert.ok(battle.roundsPlayed > 1, 'granica gubitaka sprecava odluku bitke u jednom krugu');
  assert.equal(detail.war.status, 'active', 'odbrana zadrzava rezerve pa rat nije zavrsen');
});

test('samo vojske direktno pod konfederacijom ulaze u njenu bitku', async () => {
  const scenario = await buildFederationScenario();
  const croatianArmy = await createArmyWithUnit(scenario.simulationId, scenario.croatiaId, 'TO Hrvatske', 'Druga brigada', [
    strongTank
  ]);

  await assert.rejects(
    () => createBattleRecord(scenario.simulationId, scenario.warId, battlePayload(scenario, { attackerGroupIds: [croatianArmy.groupId] })),
    /ne pripada vojskama aktivnih ucesnika/
  );
});

test.after(removeTemporaryDatabase);
