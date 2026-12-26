import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addWarParticipantRecords,
  all,
  buildWarScenario,
  concludeBattleRecord,
  createConfederation,
  createPeaceAgreementRecord,
  createStandardBattle,
  createState,
  executeSimulationNextTurn,
  getWarDetailRecord,
  removeTemporaryDatabase,
  run,
  strongTank,
  weakTank
} from '../helpers/warBattleTestHarness.js';

test('sporazum zahteva aktivnog potpisnika sa obe strane rata', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await assert.rejects(() => createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Jednostrani papir',
    scope: 'ceasefire',
    ceasefireDurationMonths: 3,
    signatoryParticipantIds: [scenario.attackerParticipantId]
  }), /obje strane/);
});

test('prekid vatre blokira nove i zamrzava postojece bitke do isteka', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);

  let detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Sestomesecni prekid',
    scope: 'ceasefire',
    ceasefireDurationMonths: 6,
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
    clauses: [{ type: 'arms_limitation', participantId: scenario.defenderParticipantId, category: 'tanks', maxQuantity: 50, durationMonths: 6 }]
  });

  assert.equal(detail.war.status, 'active');
  assert.equal(detail.war.activeCeasefire.ceasefireUntilTurnNumber, 2);
  await assert.rejects(() => createStandardBattle(scenario, { name: 'Nedozvoljena bitka' }), /prekid vatre/);

  await executeSimulationNextTurn(scenario.simulationId);
  detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  assert.equal(detail.activeBattles[0].roundsPlayed, 0);
  await executeSimulationNextTurn(scenario.simulationId);
  detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  assert.equal(detail.activeBattles[0].roundsPlayed, 0);
  await executeSimulationNextTurn(scenario.simulationId);
  detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  assert.equal(detail.battles[0].roundsPlayed, 1);
  assert.equal(detail.war.activeCeasefire, null);
});

test('izvrsive odredbe prenose teritoriju i otvaraju reparacije', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  let detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Teritorijalni i finansijski mir',
    scope: 'comprehensive',
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
    clauses: [
      { type: 'territory_transfer', fromParticipantId: scenario.defenderParticipantId,
        toParticipantId: scenario.attackerParticipantId, amountKm2: 25 },
      { type: 'reparation', debtorParticipantId: scenario.defenderParticipantId,
        creditorParticipantId: scenario.attackerParticipantId, totalAmount: 1200, installmentCount: 3 }
    ]
  });

  assert.equal(detail.peaceAgreements[0].clauses.length, 2);
  assert.equal(detail.peaceAgreements[0].clauses[1].remainingAmount, 1200);
  const states = await all('SELECT id, territories FROM simulation_states WHERE id IN (?, ?) ORDER BY id;', [
    scenario.attackerStateId, scenario.defenderStateId
  ]);
  assert.deepEqual(states.map((row) => Number(row.territories)), [1025, 975]);

  await executeSimulationNextTurn(scenario.simulationId);
  detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  assert.equal(detail.peaceAgreements[0].clauses[1].paidInstallments, 1);
  assert.equal(detail.peaceAgreements[0].clauses[1].remainingAmount, 800);
});

test('konfederacija razmenjuje teritoriju preko izabrane clanice', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const memberStateId = await createState(scenario.simulationId, 'Teritorijalna clanica', 200);
  const confederationId = await createConfederation(scenario.simulationId, 'Savezna drzava', [memberStateId]);
  await addWarParticipantRecords(scenario.simulationId, scenario.warId, { side: 'A', participantIds: [confederationId] });
  const beforePeace = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  const confederation = beforePeace.sides.A.participants.find((entry) => entry.stateId === confederationId);

  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Razmena preko clanice',
    scope: 'partial',
    signatoryParticipantIds: [confederation.id, scenario.defenderParticipantId],
    exitingParticipantIds: [confederation.id],
    clauses: [{
      type: 'territory_transfer',
      fromParticipantId: scenario.defenderParticipantId,
      toParticipantId: confederation.id,
      toTerritorialStateId: memberStateId,
      amountKm2: 25
    }]
  });

  const [member] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [memberStateId]);
  const [defender] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [scenario.defenderStateId]);
  const movement = detail.peaceAgreements[0].clauses[0].territoryMovements[0];
  assert.equal(Number(member.territories), 225);
  assert.equal(Number(defender.territories), 975);
  assert.equal(movement.toStateId, memberStateId);
  assert.equal(movement.toStateName, 'Teritorijalna clanica');
});

test('posebna odredba ponistava neto teritorijalne promene iz rata', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario, { targetTerritory: 10, backlineTerritory: 10 });
  const [battle] = await all('SELECT id FROM simulation_battles WHERE war_id = ? ORDER BY id DESC LIMIT 1;', [scenario.warId]);
  await run('UPDATE simulation_battles SET front_position = 6 WHERE id = ?;', [battle.id]);
  await concludeBattleRecord(scenario.simulationId, scenario.warId, battle.id, { role: 'attacker' });

  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Povratak na pocetne granice',
    scope: 'ceasefire',
    ceasefireDurationMonths: 3,
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
    clauses: [{ type: 'territory_restoration' }]
  });
  const states = await all('SELECT id, territories FROM simulation_states WHERE id IN (?, ?) ORDER BY id;', [
    scenario.attackerStateId, scenario.defenderStateId
  ]);
  const clause = detail.peaceAgreements[0].clauses[0];

  assert.deepEqual(states.map((row) => Number(row.territories)), [1000, 1000]);
  assert.equal(clause.type, 'territory_restoration');
  assert.equal(clause.territoryMovements[0].kind, 'restoration');
  assert.equal(clause.territoryMovements[0].amountKm2, 6);
});

test('nevalidna odredba ponistava ceo sporazum', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await assert.rejects(() => createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Neizvrsiv sporazum',
    scope: 'comprehensive',
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
    clauses: [{ type: 'territory_transfer', fromParticipantId: scenario.defenderParticipantId,
      toParticipantId: scenario.attackerParticipantId, amountKm2: 5000 }]
  }), /nerezervisane teritorije/);

  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  assert.equal(detail.war.status, 'active');
  assert.equal(detail.peaceAgreements.length, 0);
});

test('odredba konfederacije uklanja clanicu uz istorijski snapshot', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const memberStateId = await createState(scenario.simulationId, 'Clanica mira', 100);
  const confederationId = await createConfederation(scenario.simulationId, 'Konfederacija mira', [memberStateId]);
  await addWarParticipantRecords(scenario.simulationId, scenario.warId, { side: 'A', participantIds: [confederationId] });
  const beforePeace = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  const confederation = beforePeace.sides.A.participants.find((entry) => entry.stateId === confederationId);

  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Sporazumni izlazak clanice',
    scope: 'partial',
    signatoryParticipantIds: [confederation.id, scenario.defenderParticipantId],
    exitingParticipantIds: [confederation.id],
    clauses: [{ type: 'confederation_withdrawal', confederationParticipantId: confederation.id, memberStateId }]
  });

  const memberships = await all('SELECT id FROM simulation_confederation_members WHERE member_state_id = ?;', [memberStateId]);
  assert.equal(memberships.length, 0);
  assert.equal(detail.peaceAgreements[0].clauses[0].memberStateName, 'Clanica mira');
});

test.after(removeTemporaryDatabase);
