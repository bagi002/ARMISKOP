import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveDiplomatEffect,
  resolveEmbassyCapacity,
  resolveEmbassyMultiplier,
  resolveEmbassyUpgradeCost
} from '../../../shared/diplomacy/index.js';
import { STATE_BUDGET } from '../../../shared/economy/index.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// Ambasade, diplomate i prognoza odnosa (REQ-SW-652..654).
const { investEmbassy, recallDiplomat, sendDiplomat } = await import('../../src/services/embassy/embassyActionService.js');
const { getEmbassyRecord } = await import('../../src/services/embassy/embassyReadService.js');
const { mergeEmbassies } = await import('../../src/repositories/embassy/embassyLifecycleRepository.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { ensureDiplomacySeeded } = await import('../../src/repositories/diplomacy/diplomacySeedRepository.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { getStateRelationsRecord } = await import('../../src/services/diplomacy/diplomacyReadService.js');
const { appointGovernmentMember } = await import('../../src/services/government/governmentActionService.js');
const { getStateGovernmentRecord } = await import('../../src/services/government/governmentReadService.js');
const { getSimulationEngineersRecord } = await import('../../src/services/education/engineerReadService.js');

async function setup() {
  const id = await createEconomySimulation();
  const severId = await stateIdByName(id, 'Sever');
  const jugId = await stateIdByName(id, 'Jug');
  await setStateBudget([severId, jugId], 10000000);
  await ensureDiplomacySeeded(id);
  return { id, severId, jugId };
}

function addEngineer({ id, severId }, changes = {}) {
  return insertEngineer(id, {
    firstName: 'Ana', lastName: 'Anic', skill: 'development', level: 1, xp: 0, homeStateId: severId, workStateId: severId,
    universityId: null, universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0, ...changes
  });
}

async function build({ id, severId, jugId }, levels = 1) {
  for (let level = 0; level < levels; level += 1) await investEmbassy(id, severId, jugId, { expectedLevel: level });
}

async function staffed(levels = 1, changes = {}) {
  const world = await setup();
  await build(world, levels);
  const engineerId = await addEngineer(world, changes);
  await sendDiplomat(world.id, world.severId, world.jugId, { engineerId });
  return { ...world, engineerId };
}

const relationOf = async ({ id, severId, jugId }) => (await all(
  'SELECT value FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;',
  [id, Math.min(severId, jugId), Math.max(severId, jugId)]
))[0]?.value ?? 0;
const diplomatCount = async ({ id }) => (await all('SELECT * FROM simulation_embassy_diplomats WHERE simulation_id = ?;', [id])).length;

test('veca ambasada: vise mjesta, jaci ucinak, skuplji nivo, najvise 5', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(resolveEmbassyUpgradeCost), [15000, 30000, 45000, 60000, 75000, null]);
  assert.deepEqual([1, 3, 5].map(resolveEmbassyCapacity), [1, 3, 5]);
  assert.deepEqual([1, 3, 5].map(resolveEmbassyMultiplier), [1, 1.5, 2]);
  const engineer = { level: 3, perkKey: null, perkXp: 0 };
  const effect = (embassyLevel, nextTurn = 5) => resolveDiplomatEffect({ engineer, embassyLevel, assignedTurn: 2, nextTurn });
  assert.equal(effect(1), 2);
  assert.equal(effect(5), 4);
  assert.equal(effect(1, 3), 1);
});

test('gradnja i ulaganje idu iz kase Spoljne obaveze, a dvostruki klik ne placa dvaput', async () => {
  const world = await setup();
  const { id, severId, jugId } = world;
  const pot = async () => (await loadPotBalances(severId))[STATE_BUDGET.FOREIGN];
  const before = await pot();
  await build(world, 2);
  assert.ok(Math.abs(before - await pot() - 45000) < 1);
  await assert.rejects(investEmbassy(id, severId, jugId, { expectedLevel: 1 }), { code: 'embassy_level_changed' });
  await assert.rejects(investEmbassy(id, severId, severId, { expectedLevel: 0 }), { code: 'embassy_same_state' });
  await setStateBudget(severId, 0);
  await assert.rejects(investEmbassy(id, severId, jugId, { expectedLevel: 2 }), { code: 'insufficient_budget' });
  assert.equal((await getEmbassyRecord(id, severId, jugId)).level, 2);
});

test('broj diplomata prati nivo i tudji inzenjer se odbija', async () => {
  const world = await setup();
  const { id, severId, jugId } = world;
  const first = await addEngineer(world);
  await assert.rejects(sendDiplomat(id, severId, jugId, { engineerId: first }), { code: 'embassy_missing' });
  await build(world);
  const foreign = await addEngineer(world, { workStateId: jugId });
  await assert.rejects(sendDiplomat(id, severId, jugId, { engineerId: foreign }), { code: 'engineer_not_in_state' });
  await sendDiplomat(id, severId, jugId, { engineerId: first });
  const second = await addEngineer(world);
  await assert.rejects(sendDiplomat(id, severId, jugId, { engineerId: second }), { code: 'embassy_full' });
  await investEmbassy(id, severId, jugId, { expectedLevel: 1 });
  assert.equal((await sendDiplomat(id, severId, jugId, { engineerId: second })).diplomats.length, 2);
});

test('prognoza je tacno ono sto potez uradi, i za negativan i za pozitivan odnos', async () => {
  const world = await staffed(3);
  for (const start of [-40, 60]) {
    await setRelationValue(world.id, world.severId, world.jugId, start, 0);
    const { forecast } = await getEmbassyRecord(world.id, world.severId, world.jugId);
    assert.ok(forecast.embassies > 0);
    const listed = (await getStateRelationsRecord(world.id, world.severId)).relations.find((entry) => entry.stateId === world.jugId);
    assert.ok(Math.abs(listed.forecast.next - forecast.next) < 1e-9);
    assert.equal(listed.embassy.level, 3);
    await executeSimulationNextTurn(world.id);
    assert.ok(Math.abs(await relationOf(world) - forecast.next) < 0.011, `${await relationOf(world)} / ${forecast.next}`);
  }
});

test('diplomata nije na trzistu rada ni u vladi, a uci perk', async () => {
  const world = await staffed(1, { perkKey: 'diplomat', perkXp: 0 });
  const { id, severId, engineerId } = world;
  assert.equal((await getStateGovernmentRecord(id, severId)).candidates.some((entry) => entry.id === engineerId), false);
  await assert.rejects(appointGovernmentMember(id, severId, { post: 'foreign', engineerId }), { code: 'engineer_is_diplomat' });
  await executeSimulationNextTurn(id);
  const [row] = await all('SELECT perk_xp, factory_id, work_state_id FROM simulation_engineers WHERE id = ?;', [engineerId]);
  assert.deepEqual({ ...row }, { perk_xp: 10, factory_id: null, work_state_id: severId });
  const list = await getSimulationEngineersRecord(id);
  assert.equal(list.engineers.find((entry) => entry.id === engineerId).status, 'diplomat');
  assert.equal(list.summary.unemployed, 0);
});

test('opoziv vraca inzenjera na trziste, a ambasada ostaje', async () => {
  const world = await staffed();
  const record = await recallDiplomat(world.id, world.severId, world.jugId, { engineerId: world.engineerId });
  assert.equal(record.level, 1);
  assert.equal(record.diplomats.length, 0);
  assert.ok(record.candidates.some((entry) => entry.engineerId === world.engineerId));
});

test('rat odmah vraca diplomate i blokira ambasadu', async () => {
  const world = await staffed();
  const { id, severId, jugId } = world;
  await insertSimulationWar(id, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [severId], sideBParticipantIds: [jugId]
  });
  assert.equal(await diplomatCount(world), 0);
  const record = await getEmbassyRecord(id, severId, jugId);
  assert.equal(record.level, 1);
  assert.ok(record.blocker);
  await assert.rejects(investEmbassy(id, severId, jugId, { expectedLevel: 1 }), { code: 'embassy_at_war' });
});

test('penzija i odlazak iz drzave prazne mjesto u ambasadi', async () => {
  const retired = await staffed(1, { graduatedTurn: -39 });
  await executeSimulationNextTurn(retired.id);
  assert.equal(await diplomatCount(retired), 0);
  const moved = await staffed();
  await run('UPDATE simulation_engineers SET work_state_id = ? WHERE id = ?;', [moved.jugId, moved.engineerId]);
  await executeSimulationNextTurn(moved.id);
  assert.equal(await diplomatCount(moved), 0);
});

test('ujedinjenje zatvara ambasadu u samom sebi, a prema trecima cuva vecu', async () => {
  const world = await staffed();
  const { id, severId, jugId } = world;
  const third = Number((await run(
    "INSERT INTO simulation_states (simulation_id, name, starting_budget, territories) VALUES (?, 'Treca', 0, 0);", [id]
  )).lastID);
  for (const [stateId, level] of [[severId, 1], [jugId, 4]]) {
    await run(
      'INSERT INTO simulation_embassies (simulation_id, state_id, host_state_id, level, built_turn) VALUES (?, ?, ?, ?, 0);',
      [id, stateId, third, level]
    );
  }
  await mergeEmbassies(id, severId, jugId, 1);
  const rows = await all('SELECT state_id, host_state_id, level FROM simulation_embassies WHERE simulation_id = ?;', [id]);
  assert.deepEqual(rows.map((row) => ({ ...row })), [{ state_id: severId, host_state_id: third, level: 4 }]);
  assert.equal(await diplomatCount(world), 0);
});

test('domacin vidi svaku stranu ambasadu i njene diplomate, posiljalac je ne vidi kod sebe', async () => {
  const world = await staffed(2);
  const { id, severId, jugId, engineerId } = world;
  const { hostedEmbassies } = await getStateRelationsRecord(id, jugId);
  assert.equal(hostedEmbassies.length, 1);
  assert.equal(hostedEmbassies[0].stateName, 'Sever');
  assert.equal(hostedEmbassies[0].level, 2);
  assert.equal(hostedEmbassies[0].capacity, 2);
  assert.deepEqual(hostedEmbassies[0].diplomats.map((entry) => [entry.engineerId, entry.name]), [[engineerId, 'Ana Anic']]);
  assert.ok(hostedEmbassies[0].effect > 0);
  assert.deepEqual((await getStateRelationsRecord(id, severId)).hostedEmbassies, []);
});
