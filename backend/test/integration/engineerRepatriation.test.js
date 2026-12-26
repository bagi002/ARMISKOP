import test from 'node:test';
import assert from 'node:assert/strict';
import { planConfederationExitRepatriation } from '../../../shared/education/engineerRepatriationPolicy.js';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { declareIndependence } = await import('../../src/services/confederation/independenceService.js');

test.after(removeTemporaryDatabase);

// REQ-SW-819: posle izlaska iz konfederacije inzenjeri se vracaju u svoje drzave.
const engineer = (id, homeStateId, workStateId, factoryId = 7) => ({ id, homeStateId, workStateId, factoryId, career: [] });

test('plan povratka: tudji odlaze iz drzave koja izlazi, njeni se vracaju; treca drzava i domaci ostaju', () => {
  const moves = planConfederationExitRepatriation([
    engineer(1, 2, 1), // iz clanice 2 radi u drzavi 1 koja izlazi -> kuci u 2
    engineer(2, 1, 3), // iz drzave 1 radi u clanici 3 -> vraca se u 1
    engineer(3, 1, 1), // domaci ostaje
    engineer(4, 9, 1), // iz trece drzave (migrant) ostaje
    engineer(5, 2, 3), // izmedju preostalih clanica ostaje
    engineer(6, 1, 9) // drzava 1, radi van konfederacije ostaje
  ], { leavingStateId: 1, remainingStateIds: [10, 2, 3], turnNumber: 40 });
  assert.deepEqual(moves.map((move) => [move.engineerId, move.toStateId, move.direction]), [[1, 2, 'outgoing'], [2, 1, 'returning']]);
  const moved = moves[0].engineer;
  assert.equal(moved.factoryId, null);
  assert.equal(moved.unemployedSince, 40);
  assert.equal(moved.arrivedStateTurn, 40);
  assert.equal(moved.career.at(-1).type, 'repatriated');
});

async function insertEngineer(simulationId, homeStateId, workStateId) {
  await run(
    `INSERT INTO simulation_engineers (simulation_id, first_name, last_name, skill, nationality_state_id, home_state_id, work_state_id, graduated_turn, arrived_state_turn)
     VALUES (?, 'Ime', 'Prezime', 'industry', ?, ?, ?, 0, 0);`,
    [simulationId, homeStateId, homeStateId, workStateId]
  );
}

test('proglasenje nezavisnosti vraca inzenjere u matice (#266)', async () => {
  const simulationId = await createSimulation('Povratak inzenjera');
  const a = await createState(simulationId, 'A', 30000);
  const b = await createState(simulationId, 'B', 30000);
  const c = await createState(simulationId, 'C', 30000);
  await createConfederation(simulationId, 'Unija', [a, b, c]);
  await insertEngineer(simulationId, a, c);
  await insertEngineer(simulationId, c, b);
  await insertEngineer(simulationId, b, a);
  const declared = await declareIndependence(simulationId, c);
  assert.deepEqual([declared.engineers.outgoing, declared.engineers.returning], [1, 1]);
  const rows = await all('SELECT home_state_id, work_state_id FROM simulation_engineers WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  assert.deepEqual(rows.map((row) => [row.home_state_id, row.work_state_id]), [[a, a], [c, c], [b, a]]);
});
