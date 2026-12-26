import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { resolveScheduledStateName, scheduleOwnedArmyNames } from '../../../shared/game/mapScenarioNameSchedule.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-army-eras-')), 'test.sqlite');
const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyStateNameScheduleTurn } = await import('../../src/services/stateNames/stateNameScheduleService.js');
const { loadPlannedArmyNames } = await import('../../src/services/maps/plannedArmyNames.js');
const { repairBalkanArmyNameEras } = await import('../../src/config/schemas/stateNameScheduleRepair.js');
const { findMapTemplateByName } = await import('../../src/services/maps/mapCatalogService.js');
await initializeDatabase();

// REQ-SW-750: istorijski nazivi snaga republika SFRJ po periodu.
const croatia = findMapTemplateByName('Balkan 1950').scenario.nameSchedule['NR Hrvatska'];
const facts = (year, leftConfederation = false) => ({ year, leftConfederation, federationMembers: null });
const armyAt = (year, left) => resolveScheduledStateName({ baseName: 'NR Hrvatska', schedule: croatia, facts: facts(year, left) }).armyName;

test('Hrvatska: milicija, TO od 1969, TO Republike 1990, Hrvatska vojska pri izlasku', () => {
  assert.equal(armyAt(1965), null);
  assert.equal(armyAt(1969), 'Teritorijalna odbrana SR Hrvatske');
  assert.equal(armyAt(1984), 'Teritorijalna odbrana SR Hrvatske');
  assert.equal(armyAt(1990), 'Teritorijalna odbrana Republike Hrvatske');
  assert.equal(armyAt(1991), 'Teritorijalna odbrana Republike Hrvatske');
  assert.equal(armyAt(1985, true), 'Hrvatska vojska');
});

test('genericko ime vojske po trenutnom imenu drzave je ime iz scenarija', () => {
  const owned = scheduleOwnedArmyNames({ baseName: 'NR Hrvatska', currentName: 'SR Hrvatska', baseArmyNames: [], schedule: croatia });
  assert.ok(owned.has('Vojska SR Hrvatska'));
  assert.ok(owned.has('Vojska NR Hrvatska'));
  assert.ok(!owned.has('Moja garda'));
});

test('AI ime nove formacije prati period i poslije promjene imena; postojeca se preimenuje', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const hr = Number(game.states.find((state) => state.name === 'NR Hrvatska').id);
  assert.equal((await loadPlannedArmyNames(id, 'NR Hrvatska', hr))[0], 'Narodna milicija Hrvatske');

  await run('UPDATE simulations SET current_year = 1984 WHERE id = ?;', [id]);
  await applyStateNameScheduleTurn(id);
  assert.equal((await loadPlannedArmyNames(id, 'SR Hrvatska', hr))[0], 'Teritorijalna odbrana SR Hrvatske');

  // Vojska nastala ranije sa generickim imenom (stara greska) dobija naziv perioda.
  await run("INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, 'Vojska SR Hrvatska');", [id, hr]);
  await applyStateNameScheduleTurn(id);
  const [army] = await all('SELECT name FROM simulation_armies WHERE state_id = ?;', [hr]);
  assert.equal(army.name, 'Teritorijalna odbrana SR Hrvatske');
});

test('popravka postojece partije upisuje novi raspored i zadrzava stara imena vojske', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const hr = Number(game.states.find((state) => state.name === 'NR Hrvatska').id);
  await run(`UPDATE simulation_state_name_schedules SET schedule_json = '[]', base_army_names = '["Teritorijalna odbrana Hrvatske"]'
    WHERE state_id = ?;`, [hr]);
  await run("DELETE FROM armiskop_data_migrations WHERE id LIKE 'state-name-schedule-army-eras%';");
  await repairBalkanArmyNameEras(run, all);
  const [row] = await all('SELECT schedule_json, base_army_names FROM simulation_state_name_schedules WHERE state_id = ?;', [hr]);
  assert.ok(JSON.parse(row.schedule_json).some((entry) => entry.armyName === 'Teritorijalna odbrana Republike Hrvatske'));
  assert.deepEqual(JSON.parse(row.base_army_names), ['Narodna milicija Hrvatske', 'Teritorijalna odbrana Hrvatske']);
});
