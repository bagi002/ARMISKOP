import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultSkillWeights } from '../../../shared/education/index.js';

// REQ-SW-1479 (Issue #1095): jedno usmjerenje za sve ili izabrane univerzitete države.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-focus-')), 'focus.sqlite');
const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');
const { insertUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { getStateUniversityFocus, saveStateUniversityFocus } = await import('../../src/services/education/universityFocusService.js');
await initializeDatabase();

const even = defaultSkillWeights('general');
const focused = defaultSkillWeights('development');
const simulation = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 } });
const simulationId = Number(simulation.id);
const stateOf = (name) => Number(simulation.states.find((state) => state.name === name).id);
const [kf, serbia, croatia, greece] = ['FNR Jugoslavija', 'NR Srbija', 'NR Hrvatska', 'Kraljevina Grčka'].map(stateOf);
const add = async (stateId, name, offset = 0) => {
  const [city] = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ? ORDER BY id LIMIT 1 OFFSET ?;', [simulationId, stateId, offset]);
  return insertUniversity(simulationId, city.id, { name, skillWeights: even, turnNumber: 0 });
};
const setControl = (stateId, control) => run('UPDATE simulation_confederation_members SET university_control = ? WHERE member_state_id = ?;', [control, stateId]);
const ids = { s1: await add(serbia, 'S1'), s2: await add(serbia, 'S2', 1), h: await add(croatia, 'H'), g1: await add(greece, 'G1'), g2: await add(greece, 'G2', 1) };
const weightsOf = async (stateId) => Object.fromEntries((await getStateUniversityFocus(simulationId, stateId)).universities.map((entry) => [entry.name, entry.skillWeights]));

test('mijenjaju se samo izabrani univerziteti', async () => {
  const saved = await saveStateUniversityFocus(simulationId, greece, { universityIds: [ids.g1], skillWeights: focused });
  assert.equal(saved.updatedCount, 1);
  assert.deepEqual(await weightsOf(greece), { G1: focused, G2: even });
});

test('konfederacija usmjerava članice, osim autonomnih, i ništa ne upisuje ako je jedan zaključan', async () => {
  await setControl(serbia, 'federal');
  await setControl(croatia, 'autonomous');
  const record = await getStateUniversityFocus(simulationId, kf);
  assert.deepEqual(record.universities.filter(({ lock }) => lock).map(({ name }) => name), ['H']);
  await assert.rejects(() => saveStateUniversityFocus(simulationId, kf, { universityIds: [ids.s1, ids.h], skillWeights: focused }), /H: Autonomija/);
  assert.deepEqual((await weightsOf(kf)).S1, even);
  await saveStateUniversityFocus(simulationId, kf, { universityIds: [ids.s1, ids.s2], skillWeights: focused });
  assert.deepEqual([(await weightsOf(kf)).S1, (await weightsOf(kf)).S2], [focused, focused]);
});

test('republika pod upravom KF ne mijenja, a pod smjernicama ostaje u njihovom opsegu', async () => {
  await assert.rejects(() => saveStateUniversityFocus(simulationId, serbia, { universityIds: [ids.s1], skillWeights: even }), /FNR Jugoslavija/);
  await setControl(serbia, 'guided');
  const { guidance } = await getStateUniversityFocus(simulationId, serbia);
  await saveStateUniversityFocus(simulationId, serbia, { universityIds: [ids.s1], skillWeights: { ...even, development: 10, maintenance: 0 } });
  const { S1 } = await weightsOf(serbia);
  for (const [key, goal] of Object.entries(guidance.target)) assert.ok(Math.abs(S1[key] - goal) <= guidance.tolerance, key);
});

test('KF uz članicu pod smjernicama dobija smjernicu odvojeno od stvarnog usmjerenja', async () => {
  await setControl(serbia, 'guided');
  await saveStateUniversityFocus(simulationId, kf, { universityIds: [ids.s1], skillWeights: focused });
  const own = { ...focused, development: focused.development - 1 };
  await saveStateUniversityFocus(simulationId, serbia, { universityIds: [ids.s1], skillWeights: own });
  const entry = (await getStateUniversityFocus(simulationId, kf)).universities.find(({ name }) => name === 'S1');
  assert.deepEqual([entry.guideline.target, entry.skillWeights], [focused, own]);
  const member = (await getStateUniversityFocus(simulationId, serbia)).universities.find(({ name }) => name === 'S1');
  assert.equal(member.guideline, null);
});

test('pogrešan izbor se odbija, a tuđu državu igrač ne usmjerava', async () => {
  await assert.rejects(() => saveStateUniversityFocus(simulationId, greece, { universityIds: [], skillWeights: focused }), /Izaberi bar jedan/);
  await assert.rejects(() => saveStateUniversityFocus(simulationId, greece, { universityIds: [ids.s1], skillWeights: focused }), /ne pripadaju/);
  await assert.rejects(() => saveStateUniversityFocus(simulationId, greece, { universityIds: [ids.g1] }), /težinu za svaku/);
  const [player] = await all('SELECT id FROM simulation_players WHERE simulation_id = ?;', [simulationId]);
  const authorize = (stateId) => authorizeMultiplayerRequest({ method: 'POST', path: `/states/${stateId}/university-focus`, simulationId, playerId: Number(player.id), body: {} });
  assert.equal(await authorize(kf), null);
  assert.notEqual(await authorize(greece), null);
});
