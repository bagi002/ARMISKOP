import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

// Finansije i spisak poteza kažu ko čuva fabrike u konfederaciji (REQ-SW-1550, REQ-SW-1551, #1168).
const { resolveFactoryLevelThreshold } = await import('../../../shared/economy/factoryPolicy.js');
const { insertFactory, updateFactoryXp } = await import('../../src/repositories/simulationCityRepository.js');
const { saveMinistryDirective } = await import('../../src/repositories/simulationMinistryDirectiveRepository.js');
const { syncStatePots } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');
const { factoryKeepTasks } = await import('../../src/services/turnTasks/factoryKeepTasks.js');
const { applyMinisterTurns } = await import('../../src/services/government/ministerTurnService.js');

const XP = resolveFactoryLevelThreshold(4) + 1;

// K je konfederacija, M njena članica sa dvije fabrike na pragu nivoa.
async function setup() {
  const world = await createWorld();
  const { simulationId, id } = world;
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id;', [id.M]);
  await run('UPDATE simulation_cities SET population = 200000 WHERE state_id = ?;', [id.M]);
  const factories = [];
  for (const name of ['Prva', 'Druga']) {
    factories.push(await insertFactory(simulationId, city.id, { name, turnNumber: 1 }));
    await updateFactoryXp(factories.at(-1), XP);
  }
  return { ...world, factories };
}

// money 0: ministar ima cilj čuvanja, ali mu rezerva ne da da potroši išta.
async function mandate({ simulationId }, stateId, { money = true, keep = true } = {}) {
  await run('UPDATE simulation_states SET starting_budget = 30000000 WHERE id = ?;', [stateId]);
  await syncStatePots(stateId);
  await saveMinistryDirective({
    simulationId, stateId, ministry: 'industry', turnNumber: 0,
    directive: { enabled: true, style: 'custom', budgetSharePercent: 100, reserve: money ? 0 : 1e12, investSurplus: false, goals: [{ key: 'keep_level', enabled: keep }] }
  });
}

const keepOf = async ({ simulationId }, stateId) => (await getStateFinanceRecord(simulationId, stateId)).ministerForecast.confederationKeep;
const tasksOf = (world, stateId) => factoryKeepTasks({ simulationId: world.simulationId, states: [{ id: stateId }] });

test('finansije konfederacije: republike pokrivaju sve kad ona sama ne daje ništa', async () => {
  const world = await setup();
  await mandate(world, world.id.K, { money: false });
  await mandate(world, world.id.M);
  const keep = await keepOf(world, world.id.K);
  assert.ok(keep.total > 0);
  assert.deepEqual([keep.federal, keep.members, keep.missing, keep.passiveMembers], [0, keep.total, 0, []]);
  assert.equal(keep.byShare.length, 101);
  assert.deepEqual(await tasksOf(world, world.id.K), []);
  // Procjena se slaže sa potezom: fabrike zaista dobiju XP iz republičke kase.
  await applyMinisterTurns(world.simulationId, 1);
  const rows = await all('SELECT xp FROM simulation_factories WHERE simulation_id = ? AND id IN (?, ?);', [world.simulationId, ...world.factories]);
  assert.ok(rows.every(({ xp }) => Number(xp) > XP));
});

test('finansije konfederacije: konfederacija pokriva sve i od republika se ne očekuje ništa', async () => {
  const world = await setup();
  await mandate(world, world.id.K);
  await mandate(world, world.id.M);
  const keep = await keepOf(world, world.id.K);
  assert.deepEqual([keep.federal, keep.members, keep.missing], [keep.total, 0, 0]);
});

test('niko nema novca: fali sve, a spisak poteza to kaže istim iznosima', async () => {
  const world = await setup();
  await mandate(world, world.id.K, { money: false });
  await mandate(world, world.id.M, { money: false });
  const keep = await keepOf(world, world.id.K);
  assert.deepEqual([keep.federal, keep.members, keep.missing, keep.missingFactories], [0, 0, keep.total, 2]);
  const [task] = await tasksOf(world, world.id.K);
  assert.equal(task.title, '2 fabrike gube nivo: konfederacija i republike ne pokrivaju čuvanje');
  assert.match(task.detail, /^Konfederacija plaća 0 EUR · republike ništa · fali [\d.]+ EUR · ugroženo radnih mjesta: [\d.]+$/);
});

test('članica bez cilja čuvanja nivoa je navedena po imenu, a obična država nema podjelu', async () => {
  const world = await setup();
  await mandate(world, world.id.K, { money: false });
  await mandate(world, world.id.M, { keep: false });
  const keep = await keepOf(world, world.id.K);
  assert.deepEqual([keep.members, keep.missingFactories, keep.passiveMembers], [0, 2, ['M']]);
  await mandate(world, world.id.A);
  assert.equal(await keepOf(world, world.id.A), null);
});
