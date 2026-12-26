import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ENGINEER_SKILL_KEYS } from '../../../shared/education/index.js';

// Issue #788 (REQ-SW-1322): igrač koji vodi KF upravlja univerzitetima u gradu članice (payer=confederation),
// osim usmjerenja autonomnih univerziteta.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-university-')), 'kf.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');
const { buildCityUniversity, updateCityUniversity } = await import('../../src/services/education/universityActionService.js');

await initializeDatabase();

const weights = (first) => Object.fromEntries(ENGINEER_SKILL_KEYS.map((key, index) => [key, index === 0 ? first : 0]));

test('igrač KF mijenja univerzitet u gradu članice; autonomnom ne mijenja usmjerenje', async () => {
  const simulation = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 } });
  const simulationId = Number(simulation.id);
  const kfId = Number(simulation.states.find((state) => state.name === 'FNR Jugoslavija').id);
  const serbiaId = Number(simulation.states.find((state) => state.name === 'NR Srbija').id);
  const [player] = await all('SELECT id FROM simulation_players WHERE simulation_id = ?;', [simulationId]);
  const [city] = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ? ORDER BY population DESC LIMIT 1;', [simulationId, serbiaId]);
  await run('UPDATE simulation_states SET starting_budget = 5000000 WHERE id = ?;', [kfId]);
  await run("UPDATE simulation_state_budget_pots SET balance = 5000000 WHERE state_id = ?;", [kfId]);
  await run("UPDATE simulation_confederation_members SET university_control = 'federal' WHERE simulation_id = ? AND member_state_id = ?;", [simulationId, serbiaId]);

  const built = await buildCityUniversity(simulationId, city.id, { name: 'Savezni univerzitet', payer: 'confederation' });
  const university = built.universities.find((item) => item.name === 'Savezni univerzitet');
  assert.ok(university, 'KF gradi univerzitet u gradu članice');
  const path = `/cities/${city.id}/universities/${university.id}`;
  const authorize = (body) => authorizeMultiplayerRequest({ method: 'PATCH', path, simulationId, playerId: Number(player.id), body });

  assert.equal(await authorize({ payer: 'confederation', skillWeights: weights(10) }), null, 'KF smije PATCH uz payer=confederation');
  assert.notEqual(await authorize({ skillWeights: weights(10) }), null, 'bez platioca KF nije vlasnik grada');

  const updated = await updateCityUniversity(simulationId, city.id, university.id, { payer: 'confederation', skillWeights: weights(10), name: 'Savezni tehnički' });
  const saved = updated.universities.find((item) => item.id === university.id);
  assert.equal(saved.name, 'Savezni tehnički');
  assert.equal(saved.skillWeights[ENGINEER_SKILL_KEYS[0]], 10);

  await run("UPDATE simulation_confederation_members SET university_control = 'autonomous' WHERE simulation_id = ? AND member_state_id = ?;", [simulationId, serbiaId]);
  await assert.rejects(
    () => updateCityUniversity(simulationId, city.id, university.id, { payer: 'confederation', skillWeights: weights(5) }),
    /autonomni/
  );
  const renamed = await updateCityUniversity(simulationId, city.id, university.id, { payer: 'confederation', name: 'Savezni opšti' });
  assert.equal(renamed.universities.find((item) => item.id === university.id).name, 'Savezni opšti', 'ime i dalje mijenja');
});
