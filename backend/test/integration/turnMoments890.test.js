import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

// REQ-SW-1439 (Issue #890): najviše jedan veliki trenutak po potezu, samo za moju državu ili susjeda.
const { insertChronicleEvents } = await import('../../src/repositories/simulationChronicleRepository.js');
const { listTurnMoments } = await import('../../src/services/turnReport/turnMomentService.js');

async function createWorld() {
  const id = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const { lastID } = await run("INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, color) VALUES (?, 'Daleka', 0, 0, '#123456');", [id]);
  const ref = async (name) => ({ id: await stateIdByName(id, name), name });
  return { id, north: await ref('Sever'), south: await ref('Jug'), far: { id: Number(lastID), name: 'Daleka' } };
}

const event = (type, key, payload, importance = 50) => ({ key, type, category: 'war', importance, payload });

async function declareWar(world, first, second) {
  const { lastID: warId } = await run(
    `INSERT INTO simulation_wars (simulation_id, name, side_a_name, side_b_name, start_turn_number, start_year, start_month) VALUES (?, 'Rat', ?, ?, 1, 2030, 1);`,
    [world.id, first.name, second.name]);
  for (const [side, state] of [['A', first], ['B', second]]) {
    await run(`INSERT INTO simulation_war_participants (simulation_id, war_id, state_id, state_name_snapshot, participant_type, side, joined_turn_number, joined_year, joined_month)
      VALUES (?, ?, ?, ?, 'state', ?, 1, 2030, 1);`, [world.id, warId, state.id, state.name, side]);
  }
  return Number(warId);
}

test('rat moje države je prvi, a savez i nabavka ga ne istiskuju', async () => {
  const world = await createWorld();
  const { north, south } = world;
  const warId = await declareWar(world, north, south);
  await insertChronicleEvents(world.id, 1, [
    event('diplo_treaty_signed', 'savez', { first: north, second: south, note: 'Savez' }, 99),
    event('diplo_treaty_signed', 'trgovina', { first: north, second: south, note: 'Trgovinski sporazum (16 poteza)' }),
    event('war_start', 'rat', { warId, warName: 'Rat', sideA: north.name, sideB: south.name }),
    event('state_grant', 'poklon', { from: north, to: south, amount: 1 })
  ]);
  const moments = await listTurnMoments(world.id, 1, [north.id]);
  assert.deepEqual(moments.map((moment) => moment.key), ['rat', 'savez']);
  assert.deepEqual([moments[0].kind, moments[0].title, moments[0].consequence], ['war', 'Sever i Jug su u ratu', 'Ratuješ protiv: Jug.']);
  assert.deepEqual(moments[0].link, { kind: 'war', id: warId });
  const colors = await all('SELECT color FROM simulation_states WHERE id IN (?, ?) ORDER BY id;', [north.id, south.id]);
  assert.deepEqual(moments[0].sides.map((side) => side.color), colors.map((row) => row.color));
  assert.deepEqual(moments[1].link, { kind: 'state', id: south.id }, 'radnja vodi do druge države, ne do moje');
  assert.deepEqual(await listTurnMoments(world.id, 2, [north.id]), []);
});

test('događaj susjeda se prikazuje, a dalekih država ne', async () => {
  const world = await createWorld();
  const { north, south, far } = world;
  const nearWar = await declareWar(world, south, far);
  await insertChronicleEvents(world.id, 1, [
    event('war_start', 'susjed', { warId: nearWar, warName: 'Rat', sideA: south.name, sideB: far.name }),
    event('city_occupied', 'daleko', { state: far, other: far, cities: [{ id: 5, name: 'Grad', isCapital: true }] })
  ]);
  const moments = await listTurnMoments(world.id, 1, [north.id]);
  assert.deepEqual(moments.map((moment) => [moment.key, moment.isMine]), [['susjed', false]]);
  assert.equal(moments[0].consequence, 'Rat je uz tvoju granicu. Ratuje susjed: Jug.');
});

test('pad glavnog grada, nezavisnost i mir imaju svoj naslov; običan grad i djelimični mir ne', async () => {
  const world = await createWorld();
  const { north, south, far } = world;
  const warId = await declareWar(world, north, south);
  const peace = { warId, warName: 'Rat', sideA: north.name, sideB: south.name };
  await insertChronicleEvents(world.id, 3, [
    event('peace', 'mir', { ...peace, endedWar: true, warTurns: 4 }, 90),
    event('war_end', 'kraj', { ...peace, warTurns: 4 }, 80),
    event('peace', 'djelimicni', { ...peace, warId: 999, endedWar: false }),
    event('city_occupied', 'grad', { state: south, other: north, cities: [{ id: 8, name: 'Betagrad', isCapital: false }] }),
    event('city_occupied', 'prestonica', { state: south, other: north, cities: [{ id: 8, name: 'Betagrad', isCapital: false }, { id: 7, name: 'Alfagrad', isCapital: true }] }),
    event('confederation_left', 'izlaz', { state: north, confederation: far, memberCount: 2 })
  ]);
  const moments = await listTurnMoments(world.id, 3, [north.id]);
  assert.deepEqual(moments.map((moment) => [moment.key, moment.title]), [
    ['prestonica', 'Pao je glavni grad: Alfagrad'], ['izlaz', 'Nezavisna država: Sever'], ['mir', 'Mir: Sever i Jug']
  ]);
  assert.deepEqual(moments.map((moment) => moment.consequence), [
    'Grad je pod okupacijom države Jug.', 'U konfederaciji Daleka ostaju 2 članice.', 'Trajanje rata „Rat“: 1 godina.'
  ]);
  assert.deepEqual(moments[0].link, { kind: 'city', id: 7 });
  await run('UPDATE simulation_states SET absorbed_into_state_id = ? WHERE id = ?;', [south.id, north.id]);
  assert.ok(!(await listTurnMoments(world.id, 3, [north.id])).some((moment) => moment.key === 'izlaz'), 'pripojena država nije nezavisna');
});
