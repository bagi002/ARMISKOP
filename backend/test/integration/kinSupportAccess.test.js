import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');
const { simulationRoutes } = await import('../../src/routes/simulationRoutes.js').then((module) => ({ simulationRoutes: module.simulationRoutes ?? module.default }));

test('pomoc sunarodnicima: rute postoje i dostupne su samo vlasniku drzave koja pomaze', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Jug');
  const owner = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'A', 0);", [simulationId])).lastID);
  const other = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'B', 1);", [simulationId])).lastID);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [owner, stateId]);
  const base = `/states/${stateId}/national-support`;
  const paths = simulationRoutes.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
  for (const [method, suffix] of [['GET', ''], ['POST', '/government'], ['POST', '/funds'], ['POST', '/uprising'], ['POST', '/birth-share']]) {
    assert.ok(paths.includes(`/:simulationId/states/:stateId/national-support${suffix}`));
    const ask = (playerId) => authorizeMultiplayerRequest({ method, path: base + suffix, simulationId, playerId, body: {} });
    assert.equal(await ask(owner), null);
    assert.ok(await ask(other));
    assert.ok(await ask(null));
  }
});
