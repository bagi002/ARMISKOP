import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideIndependenceResponse,
  requirePassageTurns,
  requireSplitPercent,
  splitPersonnel
} from '../../../shared/confederation/index.js';
import {
  all,
  createArmyWithUnit,
  createConfederation,
  createSimulation,
  createState,
  removeTemporaryDatabase,
  run,
  strongTank
} from '../helpers/warBattleTestHarness.js';

const { declareIndependence, respondIndependenceCrisis } = await import(
  '../../src/services/confederation/independenceService.js'
);

const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { saveMandateOptionRow } = await import('../../src/repositories/government/mandateRepository.js');
const { insertSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { answerPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');

test.after(removeTemporaryDatabase);

test('politika nezavisnosti: prolaz, split i AI odgovor', () => {
  assert.ok(requirePassageTurns(2).error);
  assert.equal(requirePassageTurns(4).value, 4);
  assert.ok(requireSplitPercent(5).error);
  assert.equal(requireSplitPercent(30).value, 30);
  assert.deepEqual(splitPersonnel(1000, 30), { kept: 700, leaving: 300 });
  // Bez uslova prolaza u mandatu: rat (fallback).
  assert.equal(decideIndependenceResponse({ relation: -10 }).response, 'war');
  assert.equal(decideIndependenceResponse({ relation: 5 }).response, 'war');
  // Opstanak KF: rat tek ispod -30; inace mirno ako su uslovi uneseni.
  assert.equal(
    decideIndependenceResponse({ relation: -10 }, { independencePassageTurns: 4, independenceSplitPercent: 30 }).response,
    'peaceful'
  );
  assert.equal(
    decideIndependenceResponse({ relation: -40 }, { independencePassageTurns: 4, independenceSplitPercent: 30 }).response,
    'war'
  );
  assert.equal(
    decideIndependenceResponse({ relation: 5 }, { independencePassageTurns: 4, independenceSplitPercent: 30 }).response,
    'peaceful'
  );
});

test('proglasenje nezavisnosti brise clanstvo i mirni odgovor daje prolaz', async () => {
  const simulationId = await createSimulation('Nezavisnost');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const bosniaId = await createState(simulationId, 'BiH', 35000);
  // Tri clanice: izlazak jedne ne raspada KF (REQ-SW-648).
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId, bosniaId]);
  await createArmyWithUnit(simulationId, federationId, 'JNA', '1. brigada', [strongTank]);

  const declared = await declareIndependence(simulationId, croatiaId);
  assert.equal(declared.confederationId, federationId);
  assert.equal(declared.status, 'awaiting_response');

  const [membership] = await all(
    'SELECT id FROM simulation_confederation_members WHERE member_state_id = ?;',
    [croatiaId]
  );
  assert.equal(membership, undefined, 'clanstvo je obrisano odmah');

  const [pending] = await all(
    "SELECT kind FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'independence_response';",
    [simulationId]
  );
  assert.ok(pending, 'konfederacija dobija odluku independence_response');

  const peaceful = await respondIndependenceCrisis(simulationId, declared.crisisId, {
    response: 'peaceful',
    passageTurns: 4,
    splitPercent: 30
  });
  assert.equal(peaceful.response, 'peaceful');
  assert.equal(peaceful.passageTurns, 4);

  const [treaty] = await all(
    "SELECT kind, grantee_state_id FROM simulation_treaties WHERE simulation_id = ? AND kind = 'passage' AND status = 'active';",
    [simulationId]
  );
  assert.ok(treaty, 'upisan je sporazum prava prolaza');
  assert.equal(Number(treaty.grantee_state_id), federationId);
});

test('odgovor ratom otvara rat konfederacija vs republika', async () => {
  const simulationId = await createSimulation('Rat za nezavisnost');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const sloveniaId = await createState(simulationId, 'Slovenija', 20000);
  const bosniaId = await createState(simulationId, 'BiH', 30000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, sloveniaId, bosniaId]);
  const declared = await declareIndependence(simulationId, sloveniaId);
  const war = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  assert.equal(war.response, 'war');
  assert.ok(war.warId);
  // Issue #322: mandat 30% - 5 p.p. rata + 10 p.p. bonusa.
  assert.equal(war.splitPercent, 35);
  assert.equal(war.splitCount, 0);

  const participants = await all(
    'SELECT state_id, side FROM simulation_war_participants WHERE war_id = ? ORDER BY side;',
    [war.warId]
  );
  assert.equal(participants.length, 2);
  assert.ok(participants.some((row) => Number(row.state_id) === federationId && row.side === 'A'));
  assert.ok(participants.some((row) => Number(row.state_id) === sloveniaId && row.side === 'B'));
});

test('rat izglasan kroz depesu odmah dijeli zatecene jedinice po stopi iz mandata umanjenoj za pet i uvecanoj za deset poena', async () => {
  const simulationId = await createSimulation('Ratna podjela');
  const republic = await createState(simulationId, 'Republika', 100);
  const member = await createState(simulationId, 'Clanica', 100);
  const federation = await createConfederation(simulationId, 'KF', [republic, member]);
  await setRelationValue(simulationId, member, republic, -40, 0);
  await saveMandateOptionRow({
    simulationId, stateId: federation, post: 'foreign', optionKey: 'foreign.consent',
    enabled: true, params: { independenceSplitPercent: 40 }, turnNumber: 0
  });
  await insertSimulationMap({
    simulationId, seed: 'war-split', generatorVersion: 'hex-v1', cellKm2: 100, cols: 2, rows: 1,
    landCells: [0, 1], holders: [republic, member], officials: [republic, member], anchors: {}
  });
  const tank = { ...strongTank, quantity: 20 };
  const federal = await createArmyWithUnit(simulationId, federation, 'Federalna vojska', 'U republici', [tank]);
  const small = await createArmyWithUnit(simulationId, federation, 'Mala vojska', 'Mala jedinica', [tank]);
  const elsewhere = await createArmyWithUnit(simulationId, member, 'Vojska članice', 'Izvan republike', [tank]);
  await run('UPDATE simulation_army_groups SET personnel = 1000, map_cell = 0 WHERE id = ?;', [federal.groupId]);
  await run('UPDATE simulation_army_groups SET personnel = 100, map_cell = 0 WHERE id = ?;', [small.groupId]);
  await run('UPDATE simulation_army_groups SET personnel = 1000, map_cell = 1 WHERE id = ?;', [elsewhere.groupId]);

  const declared = await declareIndependence(simulationId, republic);
  await answerPendingDecision(simulationId, federation, declared.pendingDecisionId, 'peaceful', null, {
    passageTurns: 4, splitPercent: 50
  });

  const [crisis] = await all(
    'SELECT status, split_percent, target_army_id FROM simulation_independence_crises WHERE id = ?;', [declared.crisisId]
  );
  assert.equal(crisis.status, 'war');
  assert.equal(crisis.split_percent, 45);
  const [transferred] = await all(
    `SELECT g.personnel, g.map_cell, w.quantity, a.state_id
     FROM simulation_army_groups g
     JOIN simulation_army_weapon_stacks w ON w.group_id = g.id
     JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.army_id = ? AND g.is_default = 0;`,
    [crisis.target_army_id]
  );
  assert.deepEqual(transferred, { personnel: 450, map_cell: 0, quantity: 9, state_id: republic });
  const source = (groupId) => all(
    `SELECT g.personnel, w.quantity FROM simulation_army_groups g
     JOIN simulation_army_weapon_stacks w ON w.group_id = g.id WHERE g.id = ?;`, [groupId]
  );
  assert.deepEqual(await source(federal.groupId), [{ personnel: 550, quantity: 11 }]);
  assert.deepEqual(await source(small.groupId), [{ personnel: 100, quantity: 20 }]);
  assert.deepEqual(await source(elsewhere.groupId), [{ personnel: 1000, quantity: 20 }]);
  assert.deepEqual(await all("SELECT id FROM simulation_treaties WHERE simulation_id = ? AND kind = 'passage';", [simulationId]), []);
  await assert.rejects(respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' }), { code: 'crisis_closed' });
});
