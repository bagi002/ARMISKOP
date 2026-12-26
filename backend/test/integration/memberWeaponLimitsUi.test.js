import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildWeaponLimitOverview } from '../../../frontend/src/utils/memberWeaponLimitsUi.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-weapon-view-')), 'test.sqlite');

// REQ-SW-757 (Issue #106): limiti po tipu za ovu drzavu i ostale clanice sa vojskom.
const zero = { armored_vehicles: 0, artillery: 0, pvo: 0, tanks: 0, helicopters: 0, aircraft: 0 };
const member = (stateId, name, rights, weaponCounts = {}) => ({ stateId, name, rights, weaponCounts });

test('prva je otvorena država; limit, zabrana, bez limita i prekoračenje su jasni', () => {
  const overview = buildWeaponLimitOverview([
    member(1, 'SR Hrvatska', { armyAllowed: true, weaponLimits: { ...zero, pvo: 3, tanks: null } }, { pvo: 1, aircraft: 10 }),
    member(2, 'SR Srbija', { armyAllowed: true, weaponLimits: null }),
    member(3, 'SR Slovenija', { armyAllowed: false, weaponLimits: null })
  ], 2);
  assert.deepEqual(overview.rows.map((row) => row.name), ['SR Srbija', 'SR Hrvatska']);
  assert.ok(overview.rows[0].isCurrent && overview.rows[0].cells.every((cell) => cell.text === 'Bez limita'));
  const cells = Object.fromEntries(overview.rows[1].cells.map((cell) => [cell.category, cell]));
  assert.deepEqual([cells.pvo.text, cells.pvo.held, cells.pvo.hint], ['Do 3', 1, 'Može još 2']);
  assert.equal(cells.tanks.text, 'Bez limita');
  assert.deepEqual([cells.helicopters.text, cells.helicopters.tone], ['Zabranjeno', 'neutral']);
  assert.deepEqual([cells.aircraft.text, cells.aircraft.tone, cells.aircraft.held], ['Zabranjeno', 'red', 10]);
  assert.deepEqual(overview.withoutArmy, ['SR Slovenija']);
  assert.deepEqual(buildWeaponLimitOverview(null, 1).rows, []);
});

test('podaci o članicama nose limite i trenutno naoružanje', async () => {
  const { all, initializeDatabase, run } = await import('../../src/config/database.js');
  const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
  const { createSimulationArmy } = await import('../../src/repositories/simulationArmyRepository.js');
  const { findMemberRules, saveMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
  const { loadConfederationMembersStance } = await import('../../src/services/diplomacy/confederationStanceRead.js');
  await initializeDatabase();
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const idOf = (name) => Number(game.states.find((state) => state.name === name).id);
  const [hr, kf] = [idOf('NR Hrvatska'), idOf('FNR Jugoslavija')];
  await saveMemberRules(id, kf, hr, { ...(await findMemberRules(id, hr)), armyAllowed: true, armyLimit: 800, weaponLimits: { ...zero, pvo: 3 } });
  await createSimulationArmy(id, { stateId: hr, name: 'TO' });
  const [group] = await all(`SELECT g.id, g.army_id FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id
    WHERE a.state_id = ? AND g.is_default = 1;`, [hr]);
  await run(`INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity)
    VALUES (?, ?, ?, 'S-75', 'pvo', 1, 1, 1, 100, 2);`, [id, group.army_id, group.id]);

  const { members } = await loadConfederationMembersStance(id, kf);
  const overview = buildWeaponLimitOverview(members, hr);
  assert.equal(overview.rows[0].name, 'NR Hrvatska');
  const pvo = overview.rows[0].cells.find((cell) => cell.category === 'pvo');
  assert.deepEqual([pvo.text, pvo.held], ['Do 3', 2]);
});
