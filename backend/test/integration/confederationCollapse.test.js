import test from 'node:test';
import assert from 'node:assert/strict';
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

const { declareIndependence } = await import('../../src/services/confederation/independenceService.js');
const { respondIndependenceCrisis } = await import('../../src/services/confederation/independenceService.js');
const {
  processDueConfederationCollapses,
  scheduleConfederationCollapseIfSingleton,
  SINGLETON_COLLAPSE_DELAY_TURNS
} = await import('../../src/services/confederation/confederationCollapseService.js');

test.after(removeTemporaryDatabase);

// REQ-SW-648 / REQ-SW-667: KF sa jednom clanicom se ne raspada odmah.

test('nezavisnost pretposljednje clanice ne raspada KF odmah — ceka odgovor', async () => {
  const simulationId = await createSimulation('Kolaps odgoda');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId]);
  await createArmyWithUnit(simulationId, federationId, 'JNA', '1. brigada', [strongTank]);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + 12000 WHERE id = ?;', [federationId]);
  await run(
    'INSERT OR IGNORE INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1960, 1);',
    [simulationId, federationId]
  );

  const declared = await declareIndependence(simulationId, croatiaId);
  assert.equal(declared.status, 'awaiting_response');
  assert.equal(declared.collapse, undefined);

  const [federation] = await all('SELECT absorbed_into_state_id FROM simulation_states WHERE id = ?;', [federationId]);
  assert.equal(federation.absorbed_into_state_id, null);

  const members = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE confederation_state_id = ?;',
    [federationId]
  );
  assert.equal(members.length, 1);
  assert.equal(Number(members[0].member_state_id), serbiaId);
});

test('miran odgovor zakazuje raspad za +5 poteza; izvrsava se na roku', async () => {
  const simulationId = await createSimulation('Kolaps +5');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId]);
  await createArmyWithUnit(simulationId, federationId, 'JNA', '1. brigada', [strongTank]);
  await run(
    'INSERT OR IGNORE INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1960, 1);',
    [simulationId, federationId]
  );

  const declared = await declareIndependence(simulationId, croatiaId);
  const peaceful = await respondIndependenceCrisis(simulationId, declared.crisisId, {
    response: 'peaceful',
    passageTurns: 4,
    splitPercent: 30
  });
  assert.equal(peaceful.collapseSchedule?.scheduled, true);
  assert.equal(peaceful.collapseSchedule?.delayTurns, SINGLETON_COLLAPSE_DELAY_TURNS);

  const [before] = await all('SELECT absorbed_into_state_id FROM simulation_states WHERE id = ?;', [federationId]);
  assert.equal(before.absorbed_into_state_id, null);

  const [sim] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  const dueTurn = Number(sim.turn_number) + SINGLETON_COLLAPSE_DELAY_TURNS;
  await run('UPDATE simulations SET turn_number = ? WHERE id = ?;', [dueTurn, simulationId]);

  const results = await processDueConfederationCollapses(simulationId, dueTurn);
  assert.equal(results.length, 1);
  assert.equal(results[0].successorId, serbiaId);

  const [federation] = await all('SELECT absorbed_into_state_id, territories FROM simulation_states WHERE id = ?;', [federationId]);
  assert.equal(Number(federation.absorbed_into_state_id), serbiaId);

  const [unSeat] = await all(
    'SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ? AND state_id = ?;',
    [simulationId, serbiaId]
  );
  assert.ok(unSeat, 'UN stolica KF prelazi na preostalu clanicu');
});

test('rat za nezavisnost brise raspored; posle mira se moze zakazati', async () => {
  const simulationId = await createSimulation('Kolaps rat');
  const a = await createState(simulationId, 'A', 30000);
  const b = await createState(simulationId, 'B', 30000);
  const federationId = await createConfederation(simulationId, 'Unija', [a, b]);

  const declared = await declareIndependence(simulationId, b);
  await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });

  const schedule = await scheduleConfederationCollapseIfSingleton(simulationId, federationId);
  assert.equal(schedule?.scheduled, false);
  assert.equal(schedule?.reason, 'at_war');

  const [row] = await all(
    'SELECT * FROM simulation_confederation_collapse_schedule WHERE confederation_state_id = ?;',
    [federationId]
  );
  assert.equal(row, undefined);
});

test('nezavisnost uz tri clanice ne raspada KF', async () => {
  const simulationId = await createSimulation('Tri clanice');
  const a = await createState(simulationId, 'A', 30000);
  const b = await createState(simulationId, 'B', 30000);
  const c = await createState(simulationId, 'C', 30000);
  const federationId = await createConfederation(simulationId, 'Unija', [a, b, c]);

  const declared = await declareIndependence(simulationId, c);
  assert.equal(declared.status, 'awaiting_response');

  const [federation] = await all('SELECT absorbed_into_state_id FROM simulation_states WHERE id = ?;', [federationId]);
  assert.equal(federation.absorbed_into_state_id, null);

  const members = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE confederation_state_id = ?;',
    [federationId]
  );
  assert.equal(members.length, 2);
});
