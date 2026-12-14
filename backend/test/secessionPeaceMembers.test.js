import test from 'node:test';
import { assessSecessionFront, decideSecessionOutcome } from '../src/services/confederation/secessionPeaceAssessment.js';
import assert from 'node:assert/strict';
import { all, createArmyWithUnit, createConfederation, createSimulation, createState, removeTemporaryDatabase, strongTank } from './warBattleTestHarness.js';

const { createPeaceAgreementRecord } = await import('../src/services/simulationWarService.js');
const { declareIndependence, respondIndependenceCrisis } = await import('../src/services/confederation/independenceService.js');
const { PENDING_DECISION_EXECUTORS } = await import('../src/services/government/pendingDecisionExecutors.js');
const { joinWarParticipants } = await import('../src/repositories/simulationWarParticipantRepository.js');
const { listActiveWarSides } = await import('../src/repositories/premier/premierWarRepository.js');
const { isMemberInSecessionWar } = await import('../src/services/confederation/secessionPeaceService.js');

test.after(removeTemporaryDatabase);

// REQ-SW-763 (Issue #112): mir koji potpise KF vrijedi i za njene clanice; clanica sama ne pregovara.
test('mir konfederacije izvodi iz rata i clanice koje su usle uz nju', async () => {
  const simulationId = await createSimulation('Mir KF');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const bosniaId = await createState(simulationId, 'BiH', 30000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId, bosniaId]);
  await createArmyWithUnit(simulationId, federationId, 'JNA', '1. brigada', [strongTank]);
  const { run } = await import('../src/config/database.js');
  await run('UPDATE simulation_confederation_members SET army_limit = 300 WHERE member_state_id = ?;', [croatiaId]);
  const declared = await declareIndependence(simulationId, croatiaId);
  await run('INSERT INTO simulation_un_memberships (simulation_id, state_id) VALUES (?, ?);', [simulationId, croatiaId]);
  const { warId } = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  const joined = new Set((await listActiveWarSides(simulationId))[0].sides.A);
  const missing = [serbiaId, bosniaId].filter((id) => !joined.has(id));
  if (missing.length) await joinWarParticipants(simulationId, warId, { side: 'A', participantIds: missing, expectedVersion: undefined });

  const [war] = await listActiveWarSides(simulationId);
  assert.equal(await isMemberInSecessionWar(simulationId, war, bosniaId), true);
  assert.equal(await isMemberInSecessionWar(simulationId, war, federationId), false);
  assert.equal(await isMemberInSecessionWar(simulationId, war, croatiaId), false);

  const principals = war.participants.filter((entry) => [federationId, croatiaId].includes(entry.stateId)).map(({ id }) => id);
  await assert.rejects(createPeaceAgreementRecord(simulationId, warId, {
    name: 'Pogresan mir', scope: 'comprehensive', signatoryParticipantIds: principals, territorialPrinciple: 'uti_possidetis'
  }), /ishod nezavisnosti/);
  await createPeaceAgreementRecord(simulationId, warId, {
    name: 'Primirje', scope: 'ceasefire', ceasefireDurationMonths: 6, signatoryParticipantIds: principals
  });
  assert.deepEqual((await all('SELECT status, war_outcome FROM simulation_independence_crises WHERE war_id = ?;', [warId]))[0],
    { status: 'war', war_outcome: null });

  await PENDING_DECISION_EXECUTORS.peace_offer(simulationId, {
    stateId: croatiaId, stateName: 'Hrvatska',
    payload: {
      warId, fromStateId: federationId, fromStateName: 'SFRJ', ceasefireTurns: 8,
      terms: { template: 'status_quo', secessionOutcome: 'reintegration', ceasefireTurns: 8, reparationsPercent: 0, reparationsTurns: 8, reparationsPayer: 'receiver' }
    }
  });
  const rows = await all('SELECT status FROM simulation_war_participants WHERE war_id = ?;', [warId]);
  assert.ok(rows.every((row) => row.status === 'exited'));
  const [row] = await all('SELECT status FROM simulation_wars WHERE id = ?;', [warId]);
  assert.equal(row.status, 'completed');
  assert.deepEqual((await all('SELECT status, war_outcome FROM simulation_independence_crises WHERE war_id = ?;', [warId]))[0],
    { status: 'resolved', war_outcome: 'reintegration' });
  const [membership] = await all(
    'SELECT confederation_state_id, un_allowed, army_limit, power_bias, independence_desire FROM simulation_confederation_members WHERE member_state_id = ?;',
    [croatiaId]
  );
  assert.deepEqual(membership, {
    confederation_state_id: federationId, un_allowed: 0, army_limit: 300, power_bias: -40, independence_desire: 90
  });
  assert.deepEqual(await all('SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ?;', [simulationId]), []);
  assert.deepEqual(await all('SELECT event_type FROM simulation_un_membership_events WHERE simulation_id = ?;', [simulationId]), [
    { event_type: 'withdrawal' }
  ]);
});

test('republika zadrzava status i dobija svoju okupiranu teritoriju po priznanju nezavisnosti', async () => {
  const simulationId = await createSimulation('Priznanje nezavisnosti');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId]);
  const declared = await declareIndependence(simulationId, croatiaId);
  const { warId } = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  const war = (await listActiveWarSides(simulationId)).find((entry) => entry.warId === warId);
  const signatories = war.participants.filter((entry) => [federationId, croatiaId].includes(entry.stateId)).map(({ id }) => id);
  const { run } = await import('../src/config/database.js');
  await run(`INSERT INTO simulation_maps
    (simulation_id, seed, generator_version, cell_km2, grid_cols, grid_rows, land_cells, holders, officials, anchors)
    VALUES (?, 'test', 1, 100, 3, 1, '[0,1,2]', ?, ?, '{}');`,
  [simulationId, JSON.stringify([serbiaId, federationId, croatiaId]), JSON.stringify([serbiaId, croatiaId, croatiaId])]);
  await run('UPDATE simulation_states SET territories = 100 WHERE id IN (?, ?);', [croatiaId, federationId]);
  const peace = { name: 'Priznanje Hrvatske', scope: 'comprehensive', signatoryParticipantIds: signatories, secessionOutcome: 'independence' };
  await assert.rejects(createPeaceAgreementRecord(simulationId, warId, { ...peace, territorialPrinciple: 'uti_possidetis' }), /zvanicnim vlasnicima/);
  await createPeaceAgreementRecord(simulationId, warId, peace);
  const [map] = await all('SELECT holders, officials FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  assert.deepEqual(JSON.parse(map.holders), [serbiaId, croatiaId, croatiaId]);
  assert.equal(map.officials, map.holders);
  const [republic] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [croatiaId]);
  assert.equal(republic.territories, 200);
  assert.equal((await all('SELECT 1 FROM simulation_confederation_members WHERE member_state_id = ?;', [croatiaId])).length, 0);
});

test('politički ustupak zavisi od okupacije i direktnih poena aktivnih učesnika', () => {
  const crisis = { confederationStateId: 1, republicStateId: 2 };
  const war = { crisis, sides: { A: [1, 3], B: [2] } };
  const map = { officials: [1, 3, 4, 2, 2], holders: [1, 3, 2, 2, 2] };
  const points = new Map([[1, 30], [2, 10], [3, 5], [4, 500]]);
  const front = assessSecessionFront(war, 1, map, points, [3, 4]);
  assert.deepEqual(front, { ourPoints: 35, theirPoints: 10, weHold: 0, theyHold: 1, ourTerritory: 3, theirTerritory: 2 });
  const params = { lostTerritoryPercent: 20 };
  assert.equal(decideSecessionOutcome(crisis, 1, 'independence', front, params).accept, false);
  assert.equal(decideSecessionOutcome(crisis, 1, 'independence', { ...front, ourPoints: 12 }, params).accept, true);
});

test('jasan teritorijalni poraz vraca republiku u konfederaciju i zatvara krizu', async () => {
  const simulationId = await createSimulation('Kapitulacija');
  const first = await createState(simulationId, 'Srbija', 100);
  const republic = await createState(simulationId, 'Hrvatska', 0);
  const federation = await createConfederation(simulationId, 'SFRJ', [first, republic]);
  const declared = await declareIndependence(simulationId, republic);
  const { warId } = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  const { run } = await import('../src/config/database.js');
  const { resolveTerritorialDefeats } = await import('../src/repositories/simulationWarTerritorialDefeatRepository.js');
  const { withTransaction } = await import('../src/repositories/simulationWarWriteHelpers.js');
  await run(`INSERT INTO simulation_maps
    (simulation_id, seed, generator_version, cell_km2, grid_cols, grid_rows, land_cells, holders, officials, anchors)
    VALUES (?, 'test', 1, 100, 2, 1, '[0,1]', ?, ?, '{}');`,
  [simulationId, JSON.stringify([first, federation]), JSON.stringify([first, republic])]);
  await run('UPDATE simulation_states SET territories = 100 WHERE id = ?;', [federation]);
  const ended = await withTransaction(() => resolveTerritorialDefeats(simulationId, { turnNumber: 2, currentYear: 2026, currentMonth: 4 }));
  assert.equal(ended[0].warId, warId);
  const [crisis] = await all('SELECT status, war_outcome FROM simulation_independence_crises WHERE war_id = ?;', [warId]);
  assert.deepEqual(crisis, { status: 'resolved', war_outcome: 'reintegration' });
  const [agreement] = await all('SELECT signed_turn_number FROM simulation_war_peace_agreements WHERE war_id = ?;', [warId]);
  assert.equal(agreement.signed_turn_number, 2);

  // 12 poteza od povratka (potez 2) nema novog otcjepljenja (Issue #129); odbijanje ne dira clanstvo.
  const { FOREIGN_SUPPORT_HANDLERS } = await import('../src/services/foreign/foreignSupportHandlers.js');
  const world = { simulationId, stateId: republic, enemies: new Map(), holderByCell: new Map(), relationOf: () => -72 };
  const planAt = async (turnNumber) => {
    await run('UPDATE simulations SET turn_number = ? WHERE id = ?;', [turnNumber, simulationId]);
    return FOREIGN_SUPPORT_HANDLERS['foreign.confederation'].plan(world, { leaveRelation: -20, leaveForKinState: false, contributionPercent: 10 });
  };
  for (const turnNumber of [2, 3, 13]) {
    const plan = await planAt(turnNumber);
    assert.equal(plan.actions.some((action) => action.action === 'declare_independence'), false);
    await assert.rejects(declareIndependence(simulationId, republic), { code: 'recent_reintegration' });
  }
  const { actions: [request] } = await planAt(13);
  assert.equal(request.action, 'rights_demand');
  const { sendAiRightsDemand } = await import('../src/services/confederation/aiRightsDemandService.js');
  const { answerPendingDecision } = await import('../src/services/government/pendingDecisionService.js');
  const demandId = await sendAiRightsDemand(simulationId, republic, request);
  await answerPendingDecision(simulationId, federation, demandId, 'reject');
  assert.equal((await planAt(14)).actions[0].action, 'declare_independence');
  const members = await all('SELECT confederation_state_id FROM simulation_confederation_members WHERE member_state_id = ?;', [republic]);
  assert.deepEqual(members, [{ confederation_state_id: federation }]);
});

test('povratak mirom odmah vraca automatsku boju republike, a rucnu ne dira (Issue #131)', async () => {
  const { run } = await import('../src/config/database.js');
  const { restoreMembership } = await import('../src/repositories/confederation/secessionSettlementRepository.js');
  const { saveStateColorSchedule } = await import('../src/repositories/stateNames/stateColorScheduleRepository.js');
  for (const manual of [0, 1]) {
    const simulationId = await createSimulation(`Boja ${manual}`);
    const first = await createState(simulationId, 'Srbija', 100);
    const republic = await createState(simulationId, 'Hrvatska', 100);
    const federation = await createConfederation(simulationId, 'SFRJ', [first, republic]);
    await saveStateColorSchedule(simulationId, {
      stateId: republic, baseColor: '#aa4834', appliedColor: '#4b44a8', startConfederationId: federation,
      schedule: [{ event: 'independence', color: '#4b44a8' }]
    });
    await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#4b44a8', republic]);
    await run('UPDATE simulation_state_color_schedules SET color_manual = ? WHERE state_id = ?;', [manual, republic]);
    const { crisisId } = await declareIndependence(simulationId, republic);
    await restoreMembership({ id: crisisId, simulationId, confederationStateId: federation, republicStateId: republic });
    const [row] = await all('SELECT color FROM simulation_states WHERE id = ?;', [republic]);
    assert.equal(row.color, manual ? '#4b44a8' : '#aa4834');
  }
});
