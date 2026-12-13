import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import {
  normalizeScenarioColorSchedules,
  resolveScheduledStateColor
} from '../../shared/game/mapScenarioColorSchedule.js';
import { normalizeMapScenario, pruneMapScenario } from '../../shared/game/mapScenario.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-colors-')), 'test.sqlite');
const { all, run, initializeDatabase } = await import('../src/config/database.js');
const { ensureStateColorScheduleSchema } = await import('../src/config/schemas/stateColorScheduleSchema.js');
const { createSimulationFromTemplate } = await import('../src/services/maps/templateCreationService.js');
const { applyStateColorScheduleTurn } = await import('../src/services/stateNames/stateColorScheduleService.js');
const { getSimulationMapRecord } = await import('../src/services/simulationMapService.js');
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
  assert.match(normalizeScenarioColorSchedules({ A: [{ color: '#112233' }] }, known).error, /godina ili dogadjaj/);
  assert.match(normalizeScenarioColorSchedules({ A: [{ event: 'x', color: '#112233' }] }, known).error, /nepoznat dogadjaj/);
  assert.match(normalizeScenarioColorSchedules({ X: [] }, known).error, /nepostojecu/);
  assert.deepEqual(
    normalizeScenarioColorSchedules({ A: [{ fromYear: '1970', color: ' #ABCDEF ' }] }, known).colorSchedule,
    { A: [{ fromYear: 1970, color: '#abcdef' }] }
  );
  const scenario = normalizeMapScenario({ colorSchedule: { A: SCHEDULE } }, ['A', 'B']).scenario;
  assert.equal(scenario.colorSchedule.A.length, 2);
  assert.deepEqual(Object.keys(pruneMapScenario({ colorSchedule: { A: SCHEDULE, Z: SCHEDULE } }, ['A']).colorSchedule), ['A']);
});

test('Balkan 1960: republika ostaje u boji federacije do izlaska, pa dobija svoju boju koja se cuva i vidi na mapi', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1960', mode: 'gm' });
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
  assert.equal(await colorOf(ids['NR Slovenija']), '#2aa198');
  assert.equal(await colorOf(ids['NR Srbija']), '#010203');
  assert.deepEqual(result.changes.map((change) => change.stateId).sort(), [ids['NR Hrvatska'], ids['NR Slovenija']].sort());

  // Drugi poziv ne mijenja nista; boja je u bazi (snimak), a mapa je vraca.
  assert.equal((await applyStateColorScheduleTurn(id)).changes.length, 0);
  const record = await getSimulationMapRecord(id);
  const onMap = (stateId) => record.states.find((state) => Number(state.id) === stateId)?.color;
  assert.equal(onMap(ids['NR Hrvatska']), '#4b44a8');
  assert.equal(onMap(ids['NR Slovenija']), '#2aa198');
  assert.notEqual(onMap(ids['NR Makedonija']), '#e07bb0');
});

test('rucni izbor boje koja postoji u rasporedu se ne mijenja pri izlasku', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1960', mode: 'gm' });
  const id = Number(game.id);
  const ids = Object.fromEntries(game.states.map((state) => [state.name, Number(state.id)]));
  const colorOf = async (stateId) => (await all('SELECT color FROM simulation_states WHERE id = ?;', [stateId]))[0].color;
  // Igrac sam bira bas boju koju raspored nosi za Hrvatsku, pa je napusta; Slovenija ostaje automatska.
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#4b44a8', ids['NR Bosna i Hercegovina']]);
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id IN (?, ?);',
    [id, ids['NR Bosna i Hercegovina'], ids['NR Slovenija']]);
  await applyStateColorScheduleTurn(id);
  assert.equal(await colorOf(ids['NR Bosna i Hercegovina']), '#4b44a8');
  assert.equal(await colorOf(ids['NR Slovenija']), '#2aa198');
  // Igrac poslije biranja boje druge drzave: raspored ne vraca staru.
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#abcdef', ids['NR Slovenija']]);
  await applyStateColorScheduleTurn(id);
  assert.equal(await colorOf(ids['NR Slovenija']), '#abcdef');
});

test('skripta za partiju u toku: boja scenarija je pocetna, rucno obojena republika se ne dira, sve u jednoj transakciji', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1960', mode: 'gm' });
  const id = Number(game.id);
  const ids = Object.fromEntries(game.states.map((state) => [state.name, Number(state.id)]));
  const colorOf = async (stateId) => (await all('SELECT color FROM simulation_states WHERE id = ?;', [stateId]))[0].color;
  // Stara partija: bez pravila boje; Hrvatska rucno obojena i vec izasla, Slovenija izasla, Srbija rucno obojena a jos u KF.
  await run('DELETE FROM simulation_state_color_schedules WHERE simulation_id = ?;', [id]);
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#4b44a8', ids['NR Hrvatska']]);
  await run('UPDATE simulation_states SET color = ? WHERE id = ?;', ['#010203', ids['NR Srbija']]);
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id IN (?, ?);',
    [id, ids['NR Hrvatska'], ids['NR Slovenija']]);
  const script = path.join(import.meta.dirname, '../scripts/addSimulationColorSchedule.js');
  const dry = execFileSync('node', [script, String(id)], { encoding: 'utf8' });
  assert.match(dry, /Samo plan/);
  assert.equal(await colorOf(ids['NR Slovenija']) === '#2aa198', false);
  execFileSync('node', [script, String(id), '--apply'], { encoding: 'utf8' });
  assert.equal(await colorOf(ids['NR Slovenija']), '#2aa198');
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
