import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { loadStatisticsEvents } = await import('../../src/services/statisticsEventsService.js');

// Oznake na grafikonu Statistike dolaze samo iz objavljene Hronike (REQ-SW-1459, Issue #921).
test('server šalje objavljene ratove i nezavisnost, bez skrivenih država i nedovršenog poteza', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const war = await run(
    `INSERT INTO simulation_wars (simulation_id, name, side_a_name, side_b_name, start_turn_number, start_year, start_month) VALUES (?, 'Rat na granici', 'Sever', 'Jug', 1, 1950, 1);`,
    [simulationId]
  );
  for (const [stateId, side] of [[severId, 'A'], [jugId, 'B']]) {
    await run(
      `INSERT INTO simulation_war_participants (simulation_id, war_id, state_id, state_name_snapshot, participant_type, side, joined_turn_number, joined_year, joined_month)
       VALUES (?, ?, ?, 'x', 'state', ?, 1, 1950, 1);`,
      [simulationId, war.lastID, stateId, side]
    );
  }
  const publish = (turn, type, payload) => run(
    'INSERT INTO simulation_chronicle_events (simulation_id, turn_number, event_key, type, category, importance, payload) VALUES (?, ?, ?, ?, ?, 70, ?);',
    [simulationId, turn, `${type}:${turn}`, type, 'war', JSON.stringify(payload)]
  );
  const warPayload = { warId: war.lastID, warName: 'Rat na granici' };
  await publish(1, 'war_start', warPayload);
  await publish(2, 'peace', { ...warPayload, endedWar: false });
  await publish(3, 'peace', { ...warPayload, endedWar: true });
  await publish(4, 'confederation_left', { state: { id: jugId, name: 'Jug' }, confederation: { id: 999, name: 'Savez' } });
  await publish(4, 'diplo_secession_talks', { state: { id: jugId, name: 'Jug' } });
  await publish(6, 'war_end', warPayload);

  const load = (hiddenId = null) => loadStatisticsEvents(simulationId, { currentTurn: 6, isVisible: (id) => id !== hiddenId && id !== 999 });
  const all = await load();
  assert.deepEqual(all.map((event) => [event.turnNumber, event.kind, event.title]), [
    [1, 'war', 'Rat na granici'], [3, 'peace', 'Rat na granici'], [4, 'independence', 'Jug napušta konfederaciju Savez']
  ]);
  assert.deepEqual(all[0].stateIds.sort(), [severId, jugId].sort());
  const limited = await load(jugId);
  assert.deepEqual(limited.map((event) => event.kind), ['war', 'peace'], 'nezavisnost skrivene države se ne šalje');
  assert.deepEqual(limited[0].stateIds, [severId]);
});
