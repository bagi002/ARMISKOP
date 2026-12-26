import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { normalizeScenarioNameSchedules, resolveScheduledStateName } from '../../../shared/game/mapScenarioNameSchedule.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "armiskop-names-")), "test.sqlite");
const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyStateNameScheduleTurn } = await import('../../src/services/stateNames/stateNameScheduleService.js');
await initializeDatabase();

// REQ-SW-709: istorijska imena drzava po godini i dogadjaju.
const SCHEDULE = [
  { fromYear: 1963, name: 'SR Slovenija' },
  { fromYear: 1990, name: 'Republika Slovenija' },
  { event: 'independence', name: 'Republika Slovenija', armyName: 'Slovenska vojska' }
];

test('aktivno ime je zadnja vazeca stavka; bez nje ime sa starta', () => {
  const facts = (year, leftConfederation = false) => ({ year, leftConfederation, federationMembers: null });
  assert.equal(resolveScheduledStateName({ baseName: 'NR Slovenija', schedule: SCHEDULE, facts: facts(1960) }).name, 'NR Slovenija');
  assert.equal(resolveScheduledStateName({ baseName: 'NR Slovenija', schedule: SCHEDULE, facts: facts(1970) }).name, 'SR Slovenija');
  const left = resolveScheduledStateName({ baseName: 'NR Slovenija', schedule: SCHEDULE, facts: facts(1975, true) });
  assert.deepEqual([left.name, left.armyName], ['Republika Slovenija', 'Slovenska vojska']);
  const rump = [{ event: 'federation_rump', name: 'SR Jugoslavija' }];
  assert.equal(resolveScheduledStateName({ baseName: 'SFRJ', schedule: rump, facts: { year: 1992, federationMembers: 2 } }).name, 'SR Jugoslavija');
  assert.equal(resolveScheduledStateName({ baseName: 'SFRJ', schedule: rump, facts: { year: 1992, federationMembers: 6 } }).name, 'SFRJ');
});

test('validacija rasporeda imena', () => {
  const known = new Set(['A']);
  assert.match(normalizeScenarioNameSchedules({ A: [{ name: 'B' }] }, known).error, /godina ili događaj/);
  assert.match(normalizeScenarioNameSchedules({ A: [{ event: 'x', name: 'B' }] }, known).error, /nepoznat događaj/);
  assert.match(normalizeScenarioNameSchedules({ X: [] }, known).error, /nepostojeću/);
  assert.deepEqual(normalizeScenarioNameSchedules({ A: [{ fromYear: '1963', name: ' B ' }] }, known).nameSchedule, { A: [{ fromYear: 1963, name: 'B' }] });
});

test('Balkan 1950: SFRJ i SR republike 1963, izlazak, rucno ime i krnja federacija', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const ids = Object.fromEntries(game.states.map((state) => [state.name, Number(state.id)]));
  const nameOf = async (stateId) => (await all('SELECT name FROM simulation_states WHERE id = ?;', [stateId]))[0].name;
  assert.equal(await nameOf(ids['FNR Jugoslavija']), 'FNR Jugoslavija');

  await run('UPDATE simulations SET current_year = 1963 WHERE id = ?;', [id]);
  await applyStateNameScheduleTurn(id);
  assert.equal(await nameOf(ids['FNR Jugoslavija']), 'SFR Jugoslavija');
  assert.equal(await nameOf(ids['NR Hrvatska']), 'SR Hrvatska');
  assert.equal(await nameOf(ids['Kraljevina Grčka']), 'Kraljevina Grčka');

  // Igrac je sam preimenovao Rumuniju: raspored ga ne pregazi.
  await run("UPDATE simulation_states SET name = 'Moja Rumunija' WHERE id = ?;", [ids['NR Rumunija']]);
  // Slovenija izlazi iz federacije i ima vojsku sa imenom iz scenarija.
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [id, ids['NR Slovenija']]);
  await run("INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, 'Narodna milicija Slovenije');", [id, ids['NR Slovenija']]);
  await run('UPDATE simulations SET current_year = 1966 WHERE id = ?;', [id]);
  await applyStateNameScheduleTurn(id);
  assert.equal(await nameOf(ids['NR Slovenija']), 'Republika Slovenija');
  assert.equal(await nameOf(ids['NR Rumunija']), 'Moja Rumunija');
  const [army] = await all('SELECT name FROM simulation_armies WHERE state_id = ?;', [ids['NR Slovenija']]);
  assert.equal(army.name, 'Slovenska vojska');

  // Ostanu samo Srbija i Crna Gora: SR Jugoslavija.
  await run(
    `DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id IN (?, ?, ?);`,
    [id, ids['NR Hrvatska'], ids['NR Bosna i Hercegovina'], ids['NR Makedonija']]
  );
  await run('UPDATE simulations SET current_year = 1992 WHERE id = ?;', [id]);
  await applyStateNameScheduleTurn(id);
  assert.equal(await nameOf(ids['FNR Jugoslavija']), 'SR Jugoslavija');
  assert.equal(await nameOf(ids['NR Hrvatska']), 'Republika Hrvatska');
  const changes = await all('SELECT old_name, new_name FROM simulation_state_name_changes WHERE simulation_id = ?;', [id]);
  assert.ok(changes.some((row) => row.old_name === 'SFR Jugoslavija' && row.new_name === 'SR Jugoslavija'));
});

test('prijem odmah primjenjuje scenario i na državu bez početnog članstva', async () => {
  const { admitConfederationMemberRecord } = await import('../../src/services/confederation/confederationMembershipAdminService.js');
  const { saveStateNameSchedule } = await import('../../src/repositories/stateNames/stateNameScheduleRepository.js');
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const federation = game.states.find(({ name }) => name === 'FNR Jugoslavija');
  const candidate = game.states.find(({ name }) => name === 'NR Rumunija');
  const schedule = [{ event: 'confederation_membership', name: 'Rumunija u federaciji' }];
  const { nameSchedule } = normalizeScenarioNameSchedules({ [candidate.name]: schedule }, new Set([candidate.name]));
  await saveStateNameSchedule(game.id, {
    stateId: candidate.id, baseName: candidate.name, startConfederationId: null, schedule: nameSchedule[candidate.name]
  });
  assert.deepEqual(await applyStateNameScheduleTurn(game.id, candidate.id), { changes: [] });
  await admitConfederationMemberRecord(game.id, federation.id, { memberStateId: candidate.id });
  const [state] = await all('SELECT name FROM simulation_states WHERE id = ?;', [candidate.id]);
  assert.equal(state.name, schedule[0].name);
  assert.deepEqual(await applyStateNameScheduleTurn(game.id, candidate.id), { changes: [] });
});
