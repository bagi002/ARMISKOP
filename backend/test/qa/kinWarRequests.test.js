import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { decideKinRequest, resolveKinWarTargetBlocker } from '../../../shared/government/index.js';
import { all, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Zahtjev stvorenoj drzavi da objavi rat i drzavi sa kojom maticna nije u ratu (REQ-SW-932, REQ-SW-933, Issue #418).
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { sendKinRequest } = await import('../../src/services/kinSupport/kinRequestService.js');
const { getKinSupportRecord } = await import('../../src/services/kinSupport/kinSupportReadService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { applyDiplomacyEvent } = await import('../../src/repositories/diplomacy/relationRepository.js');

const NAMES = ['Maticna', 'Stvorena', 'Susjed', 'Treca'];

async function setup({ points = 1000, targetPoints = 400, relation = 60, targetRelation = -60 } = {}) {
  const simulation = await createSimulationRecord({
    name: 'Rat po zahtjevu', startYear: 2030,
    states: NAMES.map((name) => ({ name, type: 'standard', startingBudgetEur: 500000, territoryKm2: 20000 })),
    map: { seed: 'kin-war', anchors: {}, cityNames: {} }
  });
  const id = Number(simulation.id);
  const ids = Object.fromEntries(await Promise.all(NAMES.map(async (name) => [name, await stateIdByName(id, name)])));
  await setStateBudget(Object.values(ids), 10000000);
  await run('INSERT INTO simulation_kin_movements (simulation_id, movement_state_id, sponsor_state_id, created_turn) VALUES (?, ?, ?, 0);', [id, ids.Stvorena, ids.Maticna]);
  for (const name of NAMES) {
    await run(
      'INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, army_points) VALUES (?, ?, 0, 1990, 1, ?);',
      [id, ids[name], name === 'Stvorena' ? points : targetPoints]
    );
  }
  const relate = (left, right, delta) => applyDiplomacyEvent(id, { turn: 0, stateAId: left, stateBId: right, kind: 'test', relationDelta: delta, note: 'test' });
  await relate(ids.Maticna, ids.Stvorena, relation);
  for (const name of ['Susjed', 'Treca']) await relate(ids.Stvorena, ids[name], targetRelation);
  const ask = (targetStateId) => sendKinRequest(id, ids.Maticna, { movementStateId: ids.Stvorena, kind: 'declare_war', targetStateId });
  const option = async () => (await getKinSupportRecord(id, ids.Maticna)).requests.movements[0];
  return { id, ids, ask, option };
}

const war = (a, b) => ({
  name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [a], sideBParticipantIds: [b], joinDefendingConfederations: false
});

test('ocjena: rat koji maticna drzava ne vodi je tezi za 15, a prijateljstvo i slaba vojska ga odbijaju', () => {
  const base = { tensionParts: [{ label: 'odnos -40', value: 14 }], superiority: 1.2, targetRelation: -40, hasBorder: true, ownPoints: 500 };
  const score = (change, relation = 60) => decideKinRequest('declare_war', { relation, war: { ...base, ...change } });
  assert.equal(score({ sponsorAtWar: true }).score, 27);
  assert.equal(score({ sponsorAtWar: false }).score, 12);
  assert.equal(score({ sponsorAtWar: false, hasBorder: false }).accepted, false);
  assert.equal(score({ sponsorAtWar: false, tensionParts: [], targetRelation: 60 }).accepted, false);
  assert.equal(score({ sponsorAtWar: false, superiority: 0.2 }).accepted, false);
  assert.equal(score({ sponsorAtWar: false, ownPoints: 0 }, 100).accepted, false);
  assert.match(score({ sponsorAtWar: false }).reason, /odnos sa metom -40, snage 1.2x, ti nisi u ratu sa tom državom/);
});

test('nemoguce mete: ona sama, blok maticne, ista KF, rat, savez (i sa KF mete), mirovni pakt, bez teritorije', () => {
  const confederationOf = new Map([[1, 10], [3, 10], [2, 20], [4, 20], [6, 30]]);
  const membersOf = new Map([[10, [1, 3]], [20, [2, 4]], [30, [6]]]);
  const input = {
    movementId: 2, sponsorId: 1, confederationOf, membersOf, enemies: new Set([7]), allies: new Set([30]),
    pactIds: new Set([8]), landlessIds: new Set([9]), joinableEnemyIds: new Set([11]), foreignWarEnemyIds: new Set([13])
  };
  [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 20].forEach((targetId) => assert.ok(resolveKinWarTargetBlocker({ ...input, targetId }), `meta ${targetId}`));
  assert.equal(resolveKinWarTargetBlocker({ ...input, targetId: 12 }), null);
});

test('prihvacen zahtjev objavljuje rat drzavi sa kojom maticna nije u ratu i ne uvlaci maticnu', async () => {
  const { id, ids, ask, option } = await setup();
  const before = await option();
  assert.deepEqual(before.declareWar.targets.map((target) => [target.name, target.sponsorAtWar]), [['Susjed', false], ['Treca', false]]);
  const target = before.declareWar.targets.sort((a, b) => b.outlook.score - a.outlook.score)[0];
  assert.ok(target.outlook.score >= 0, target.outlook.reason);
  const result = await ask(target.stateId);
  assert.equal(result.accepted, true);
  const rows = await all("SELECT state_id, side FROM simulation_war_participants WHERE war_id = ? AND status = 'active' ORDER BY side;", [result.warId]);
  assert.deepEqual(rows.map((row) => [row.state_id, row.side]), [[ids.Stvorena, 'A'], [target.stateId, 'B']]);
  const after = await option();
  assert.equal(after.declareWar.targets.some((entry) => entry.stateId === target.stateId), false);
  await assert.rejects(ask(target.stateId), { code: 'kin_request_repeated' });
  assert.equal((await all('SELECT COUNT(*) AS n FROM simulation_war_participants WHERE simulation_id = ? AND state_id = ?;', [id, ids.Maticna]))[0].n, 0);
});

test('odbijen zahtjev vraca razlog i ne pocinje rat', async () => {
  const { id, ids, ask } = await setup({ points: 50, targetPoints: 1000, targetRelation: 40 });
  const result = await ask(ids.Susjed);
  assert.equal(result.accepted, false);
  assert.match(result.reason, /odnos sa metom 40.*preslaba je.*ti nisi u ratu/);
  assert.equal((await all('SELECT COUNT(*) AS n FROM simulation_wars WHERE simulation_id = ?;', [id]))[0].n, 0);
});

test('saveznik i neprijatelj iz naseg rata se ne nude za objavu; pakt ostaje moguc uz kaznu', async () => {
  const { id, ids, ask, option } = await setup();
  const scoreOf = async (stateId) => (await option()).declareWar.targets.find((entry) => entry.stateId === stateId)?.outlook.score;
  const free = await scoreOf(ids.Susjed);
  await insertTreaty(id, { kind: 'non_aggression', stateAId: ids.Stvorena, stateBId: ids.Susjed, startTurn: 0 });
  assert.ok(await scoreOf(ids.Susjed) < free - 10);
  await insertTreaty(id, { kind: 'alliance', stateAId: ids.Stvorena, stateBId: ids.Susjed, startTurn: 0 });
  await assert.rejects(ask(ids.Susjed), { code: 'kin_request_impossible' });
  await insertSimulationWar(id, war(ids.Maticna, ids.Treca));
  await assert.rejects(ask(ids.Treca), { code: 'kin_request_impossible' });
  const current = await option();
  assert.equal(current.wars.length, 1);
  assert.deepEqual(current.declareWar.targets, []);
});

test('neprijatelj iz ustanka u koji treca drzava ne smije se ne nudi ni za zaseban rat (#398)', async () => {
  const { id, ids, ask, option } = await setup();
  const warId = await insertSimulationWar(id, war(ids.Maticna, ids.Treca));
  await run(
    'INSERT INTO simulation_uprisings (simulation_id, state_id, target_state_id, nationality_state_id, war_id, turn_number, cell_count, city_ids) VALUES (?, ?, ?, ?, ?, 0, 1, ?);',
    [id, ids.Treca, ids.Maticna, ids.Treca, warId, '[]']
  );
  await assert.rejects(ask(ids.Treca), { code: 'kin_request_impossible', message: /treće države ne ulaze/ });
  const current = await option();
  assert.equal(current.wars.length, 0);
  assert.deepEqual(current.declareWar.targets.map((entry) => entry.name), ['Susjed']);
});

test('UI: izbor mete razdvaja "U ratu sa nama" i "Ostale države" i prikazuje razlog', () => {
  const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
  const { KIN_REQUEST_ACTIONS, requestChoices } = load('utils/kinRequestUi.js');
  const action = KIN_REQUEST_ACTIONS.find((entry) => entry.pick === 'war');
  const outlook = { score: -5, label: 'vjerovatno odbija', reason: 'Odbija: odnos 10.' };
  const option = {
    movementStateId: 9, requestedThisTurn: [], uprisingTargets: [], wars: [{ warId: 4, name: 'Rat sa Trecom' }],
    outlook: { joinWar: { 4: { score: 5, label: 'vjerovatno prihvata' } } },
    declareWar: { blocker: null, targets: [{ stateId: 3, name: 'Susjed', sponsorAtWar: false, outlook }] }
  };
  assert.deepEqual(requestChoices(action, option, []).map((entry) => [entry.kind, entry.body]), [['join_war', { warId: 4 }], ['declare_war', { targetStateId: 3 }]]);
  const draw = (value) => renderInRouter(React.createElement(load('components/kin/KinRequestAction.jsx').default, { action, option: value, thirdStates: [], busy: false }));
  assert.match(draw(option), /optgroup label="U ratu sa nama \(1\)".*optgroup label="Ostale države \(1\)"/s);
  assert.match(draw({ ...option, wars: [] }), /Odbija: odnos 10\./);
});
