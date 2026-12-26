import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');
const { default: routes } = await import('../../src/routes/simulationRoutes.js');

test('ambasadom upravlja samo vlasnik drzave koja salje, ne domacin', async () => {
  const simulationId = await createEconomySimulation();
  const [sender, host] = [await stateIdByName(simulationId, 'Sever'), await stateIdByName(simulationId, 'Jug')];
  const addPlayer = async (stateId, seat) => {
    const playerId = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, ?, ?);", [simulationId, `P${seat}`, seat])).lastID);
    await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, stateId]);
    return playerId;
  };
  const owner = await addPlayer(sender, 0);
  const other = await addPlayer(host, 1);
  const registered = routes.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
  for (const [method, suffix] of [['GET', ''], ['POST', '/invest'], ['POST', '/diplomats'], ['POST', '/diplomats/recall']]) {
    assert.ok(registered.includes(`/:simulationId/states/:stateId/embassies/:hostId${suffix}`));
    const ask = (playerId) => authorizeMultiplayerRequest({
      method, path: `/states/${sender}/embassies/${host}${suffix}`, simulationId, playerId, body: {}
    });
    assert.equal(await ask(owner), null);
    assert.ok(await ask(other));
  }
});
