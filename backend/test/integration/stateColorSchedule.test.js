import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import {
  normalizeScenarioColorSchedules,
  resolveScheduledStateColor
} from '../../../shared/game/mapScenarioColorSchedule.js';
import { normalizeMapScenario, pruneMapScenario } from '../../../shared/game/mapScenario.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-colors-')), 'test.sqlite');
const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { ensureStateColorScheduleSchema } = await import('../../src/config/schemas/stateColorScheduleSchema.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyStateColorScheduleTurn } = await import('../../src/services/stateNames/stateColorScheduleService.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { updateSimulationStateRecord } = await import('../../src/services/simulationStateService.js');
const { saveStateColorSchedule } = await import('../../src/repositories/stateNames/stateColorScheduleRepository.js');
await initializeDatabase();

// REQ-SW-743: promjena boje drzave po godini ili dogadjaju.
const SCHEDULE = [
  { fromYear: 1970, color: '#112233' },
  { event: 'independence', color: '#2aa198' }
];

test('boja je zadnja vazeca stavka; bez nje boja sa starta', () => {
  const facts = (year, leftConfederation = false) => ({ year, leftConfederation, federationMembers: null });
  const base = '#aa4834';
  assert.equal(resolveScheduledStateColor({ baseColor: base, schedule: SCHEDULE, facts: facts(1960) }).color, base);
  assert.equal(resolveScheduledStateColor({ baseColor: base, schedule: SCHEDULE, facts: facts(1971) }).color, '#112233');
  assert.equal(resolveScheduledStateColor({ baseColor: base, schedule: SCHEDULE, facts: facts(1960, true) }).color, '#2aa198');
});

test('validacija rasporeda boja i scenarija', () => {
  const known = new Set(['A']);
  assert.match(normalizeScenarioColorSchedules({ A: [{ event: 'independence', color: 'crvena' }] }, known).error, /#rrggbb/);
  assert.match(normalizeScenarioColorSchedules({ A: [{ color: '#112233' }] }, known).error, /godina ili događaj/);
  assert.match(normalizeScenarioColorSchedules({ A: [{ event: 'x', color: '#112233' }] }, known).error, /nepoznat događaj/);
  assert.match(normalizeScenarioColorSchedules({ X: [] }, known).error, /nepostojeću/);
  assert.deepEqual(
    normalizeScenarioColorSchedules({ A: [{ fromYear: '1970', color: ' #ABCDEF ' }] }, known).colorSchedule,
    { A: [{ fromYear: 1970, color: '#abcdef' }] }
  );
  const scenario = normalizeMapScenario({ colorSchedule: { A: SCHEDULE } }, ['A', 'B']).scenario;
  assert.equal(scenario.colorSchedule.A.length, 2);
  assert.deepEqual(Object.keys(pruneMapScenario({ colorSchedule: { A: SCHEDULE, Z: SCHEDULE } }, ['A']).colorSchedule), ['A']);
});

test('Balkan 1950: republika ostaje u boji federacije do izlaska, pa dobija svoju boju koja se cuva i vidi na mapi', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const ids = Object.fromEntries(game.states.map((state) => [state.name, Number(state.id)]));
  const colorOf = async (stateId) => (await all('SELECT color FROM simulation_states WHERE id = ?;', [stateId]))[0].color;
  const startColor = await colorOf(ids['NR Hrvatska']);

  await run('UPDATE simulations SET current_year = 1970 WHERE id = ?;', [id]);
  await applyStateColorScheduleTurn(id);
  assert.equal(await colorOf(ids['NR Hrvatska']), startColor);

  // Hrvatska i Slovenija izlaze; Srbija je rucno odabrala svoju boju pa je raspored ne dira.
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#010203', ids['NR Srbija']]);
  await run(
    'DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id IN (?, ?, ?);',
    [id, ids['NR Hrvatska'], ids['NR Slovenija'], ids['NR Srbija']]
  );
  const result = await applyStateColorScheduleTurn(id);
  assert.equal(await colorOf(ids['NR Hrvatska']), '#4b44a8');
  assert.equal(await colorOf(ids['NR Slovenija']), '#70c8ef');
  assert.equal(await colorOf(ids['NR Srbija']), '#010203');
  assert.deepEqual(result.changes.map((change) => change.stateId).sort(), [ids['NR Hrvatska'], ids['NR Slovenija']].sort());

  // Drugi poziv ne mijenja nista; boja je u bazi (snimak), a mapa je vraca.
  assert.equal((await applyStateColorScheduleTurn(id)).changes.length, 0);
  const record = await getSimulationMapRecord(id);
  const onMap = (stateId) => record.states.find((state) => Number(state.id) === stateId)?.color;
  assert.equal(onMap(ids['NR Hrvatska']), '#4b44a8');
  assert.equal(onMap(ids['NR Slovenija']), '#70c8ef');
  assert.notEqual(onMap(ids['NR Makedonija']), '#e07bb0');
});

test('rucni izbor boje: kroz izmjenu drzave, i povratak na zadnju automatsku boju, raspored ne pregazi', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const bih = game.states.find((state) => state.name === 'NR Bosna i Hercegovina');
  const stateId = Number(bih.id);
  const colorOf = async () => (await all('SELECT color FROM simulation_states WHERE id = ?;', [stateId]))[0].color;
  const edit = (color) => updateSimulationStateRecord(id, stateId, { name: bih.name, color });
  // Dva rasporeda: izlazak iz federacije -> #d9b73a, od 1980 -> #889900.
  await saveStateColorSchedule(id, {
    stateId, baseColor: await colorOf(), startConfederationId: (await all(
      'SELECT confederation_state_id AS c FROM simulation_confederation_members WHERE member_state_id = ?;', [stateId]))[0].c,
    schedule: [{ event: 'independence', color: '#d9b73a' }, { fromYear: 1980, color: '#889900' }]
  });
  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [stateId]);
  await run('UPDATE simulations SET current_year = 1970 WHERE id = ?;', [id]);
  await applyStateColorScheduleTurn(id);
  assert.equal(await colorOf(), '#d9b73a');
  // Izmjena drzave bez promjene boje ne znaci rucni izbor.
  await edit('#d9b73a');
  // Igrac bira drugu boju pa se vraca na zadnju automatsku.
  await edit('#445566');
  await edit('#d9b73a');
  assert.equal(await colorOf(), '#d9b73a');
  await run('UPDATE simulations SET current_year = 1981 WHERE id = ?;', [id]);
  await applyStateColorScheduleTurn(id);
  assert.equal(await colorOf(), '#d9b73a');
  assert.equal((await all('SELECT color_manual FROM simulation_state_color_schedules WHERE state_id = ?;', [stateId]))[0].color_manual, 1);
});

test('izmjena drzave bez promjene boje ne gasi automatsku promjenu', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const hr = game.states.find((state) => state.name === 'NR Hrvatska');
  const [{ color }] = await all('SELECT color FROM simulation_states WHERE id = ?;', [hr.id]);
  await updateSimulationStateRecord(id, Number(hr.id), { name: hr.name, color });
  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [hr.id]);
  await applyStateColorScheduleTurn(id);
  assert.equal((await all('SELECT color FROM simulation_states WHERE id = ?;', [hr.id]))[0].color, '#4b44a8');
});

test('skripta za partiju u toku: boja scenarija je pocetna, rucno obojena republika se ne dira, sve u jednoj transakciji', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const ids = Object.fromEntries(game.states.map((state) => [state.name, Number(state.id)]));
  const colorOf = async (stateId) => (await all('SELECT color FROM simulation_states WHERE id = ?;', [stateId]))[0].color;
  // Stara partija: bez pravila boje; Hrvatska rucno obojena i vec izasla, Slovenija izasla, Srbija rucno obojena a jos u KF.
  await run('DELETE FROM simulation_state_color_schedules WHERE simulation_id = ?;', [id]);
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#4b44a8', ids['NR Hrvatska']]);
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#010203', ids['NR Srbija']]);
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id IN (?, ?);',
    [id, ids['NR Hrvatska'], ids['NR Slovenija']]);
  // Slovenija vec ima raniji raspored i boju koju je raspored upisao.
  const oldSloveniaColor = '#2aa198';
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', [oldSloveniaColor, ids['NR Slovenija']]);
  await run(
    `INSERT INTO simulation_state_color_schedules
       (state_id, simulation_id, base_color, applied_color, start_confederation_id, schedule_json)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [ids['NR Slovenija'], id, '#96402e', oldSloveniaColor, ids['FNR Jugoslavija'],
      JSON.stringify([{ event: 'independence', color: oldSloveniaColor }])]
  );
  const script = path.join(import.meta.dirname, '../../scripts/addSimulationColorSchedule.js');
  const dry = execFileSync('node', [script, String(id)], { encoding: 'utf8' });
  assert.match(dry, /Samo plan/);
  assert.equal(await colorOf(ids['NR Slovenija']), oldSloveniaColor);
  execFileSync('node', [script, String(id), '--apply'], { encoding: 'utf8' });
  assert.equal(await colorOf(ids['NR Slovenija']), '#70c8ef');
  assert.equal(await colorOf(ids['NR Hrvatska']), '#4b44a8');
  assert.equal(await colorOf(ids['NR Srbija']), '#010203');
  // Srbija je rucno obojena, pa ni pri kasnijem izlasku ne dobija boju rasporeda.
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [id, ids['NR Srbija']]);
  await applyStateColorScheduleTurn(id);
  assert.equal(await colorOf(ids['NR Srbija']), '#010203');
});

test('migracija: stara partija bez rasporeda se ne dira, a seme je idempotentna', async () => {
  const [{ id }] = await all('SELECT id FROM simulations ORDER BY id LIMIT 1;');
  await run('DROP TABLE simulation_state_color_schedules;');
  await ensureStateColorScheduleSchema(run);
  await ensureStateColorScheduleSchema(run);
  const colorsBefore = await all('SELECT id, color FROM simulation_states WHERE simulation_id = ? ORDER BY id;', [id]);
  assert.deepEqual((await applyStateColorScheduleTurn(id)).changes, []);
  assert.deepEqual(await all('SELECT id, color FROM simulation_states WHERE simulation_id = ? ORDER BY id;', [id]), colorsBefore);
  await initializeDatabase();
  assert.equal((await all('SELECT COUNT(*) AS n FROM simulation_state_color_schedules;'))[0].n, 0);
});
