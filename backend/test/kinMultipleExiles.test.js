import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from './economyTestHarness.js';

// Issue #272: sponzor moze osnovati vise vlada u egzilu, i za istu drzavu.
const { foundExileGovernment } = await import('../src/services/kinSupport/kinGovernmentService.js');
const { nationalityOf } = await import('./nationalityTestFactory.js');

test('sponzor osniva drugu vladu u egzilu i za istu drzavu dijaspore', async () => {
  const id = await createEconomySimulation();
  const severId = await stateIdByName(id, 'Sever');
  const jugId = await stateIdByName(id, 'Jug');
  await setStateBudget([severId, jugId], 10000000);
  const [city] = await all('SELECT id, population FROM simulation_cities WHERE state_id = ? ORDER BY id;', [severId]);
  const nation = await nationalityOf(jugId);
  const hostNation = await nationalityOf(severId);
  await run('DELETE FROM simulation_city_population_nationalities WHERE city_id = ?;', [city.id]);
  const own = Math.floor(city.population * 0.3);
  await run('INSERT INTO simulation_city_population_nationalities VALUES (?, ?, ?, ?);', [id, city.id, nation, own]);
  await run('INSERT INTO simulation_city_population_nationalities VALUES (?, ?, ?, ?);', [id, city.id, hostNation, city.population - own]);

  const first = await foundExileGovernment(id, jugId, { name: 'Prva vlada', amount: 20000, hostStateId: severId });
  const second = await foundExileGovernment(id, jugId, { name: 'Druga vlada', amount: 20000, hostStateId: severId });
  assert.notEqual(first.movementStateId, second.movementStateId);
  // Vlada u egzilu i dalje ne osniva svoju vladu u egzilu.
  await assert.rejects(foundExileGovernment(id, first.movementStateId, { name: 'Treca', amount: 20000, hostStateId: severId }));
});
