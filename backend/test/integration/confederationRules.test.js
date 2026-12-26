import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { normalizeMemberRules, resolveArmyDenial, resolveUnDenial } from '../../../shared/confederation/memberRulesPolicy.js';
import { normalizeMapScenario } from '../../../shared/game/mapScenario.js';
import { buildRuleDrafts, describeRuleRow, draftsToPayload, validateRuleDrafts } from '../../../frontend/src/utils/confederationRulesUi.js';

// Pravila konfederacije po republici (REQ-SW-611).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-confed-rules-')), 'rules.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { getMapTemplate } = await import('../../src/services/maps/mapCatalogService.js');
const { toCreationPayload } = await import('../../src/services/maps/mapTemplateFormat.js');
const { resolveStateArmyDenial } = await import('../../src/repositories/confederation/confederationRulesGuard.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = app.listen(0);
const apiUrl = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());

async function call(method, url, body) {
  const response = await fetch(`${apiUrl}${url}`, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, json: await response.json() };
}

async function createBalkan(mapTemplateId = 'balkan-1950') {
  const created = await call('POST', '/simulations', { mapTemplateId, mode: 'gm' });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const ids = Object.fromEntries(created.json.data.states.map((state) => [state.name, Number(state.id)]));
  return { id: Number(created.json.data.id), ids };
}

test('pravila: podrazumijevano sve dozvoljeno, zabrana vojske, limit vojnika i zabrana UN', () => {
  assert.deepEqual(normalizeMemberRules({}).rules, { unAllowed: true, armyAllowed: true, armyLimit: null, powerBias: 0, independenceDesire: 40, powerFocus: 'republic', independence: 'open' });
  assert.deepEqual(normalizeMemberRules({ armyAllowed: false, armyLimit: 3000 }).rules, { unAllowed: true, armyAllowed: false, armyLimit: null, powerBias: 0, independenceDesire: 40, powerFocus: 'republic', independence: 'open' });
  assert.match(normalizeMemberRules({ armyLimit: 500000 }).error, /od 0 do 100/);
  assert.match(resolveArmyDenial({ armyAllowed: false }, 0, 'SFRJ'), /SFRJ ne dozvoljava/);
  assert.match(resolveArmyDenial({ armyAllowed: true, armyLimit: 5000 }, 5001), /najviše 5.*vojnika/);
  assert.equal(resolveArmyDenial({ armyAllowed: true, armyLimit: 5000 }, 5000), null);
  assert.equal(resolveArmyDenial(null, 9), null, 'država van konfederacije nema ograničenja');
  assert.match(resolveUnDenial({ unAllowed: false }), /članstvo u UN/);
});

test('UI nacrti pravila: limit kao tekst, provjera i tijelo zahtjeva', () => {
  const drafts = buildRuleDrafts([{
    stateId: 1, name: 'NR Srbija', unAllowed: true, armyAllowed: true, armyLimit: 5000,
    armyCount: 3, soldierCount: 6000, isUnMember: false
  }]);
  assert.equal(drafts[0].armyLimit, '5000');
  assert.match(describeRuleRow(drafts[0]), /iznad limita/);
  assert.match(validateRuleDrafts([{ ...drafts[0], armyLimit: '999999' }]), /od 0 do 100/);
  assert.deepEqual(draftsToPayload([{ ...drafts[0], armyLimit: '' }]), [{ stateId: 1, unAllowed: true, armyAllowed: true, armyLimit: null, weaponLimits: null, universityControl: 'guided', foreignAutonomy: 'limited' }]);
});

test('konfederacija mijenja pravila; nova vojska i zahtjev za UN postuju pravila', async () => {
  const game = await createBalkan();
  const confederationId = game.ids['FNR Jugoslavija'];
  const record = await call('GET', `/simulations/${game.id}/states/${confederationId}/confederation-rules`);
  assert.equal(record.status, 200, JSON.stringify(record.json));
  assert.equal(record.json.data.members.length, 6);
  // Balkan 1950 (REQ-SW-688): istorijski republike nemaju UN ni sopstvenu vojsku dok ih KF ne pusti.
  assert.ok(record.json.data.members.every((member) => !member.unAllowed && !member.armyAllowed));
  assert.equal((await call('GET', `/simulations/${game.id}/states/${game.ids['NR Bugarska']}/confederation-rules`)).status, 400, 'samo konfederacija');

  const slovenia = game.ids['NR Slovenija'];
  const serbia = game.ids['NR Srbija'];
  const saved = await call('PUT', `/simulations/${game.id}/states/${confederationId}/confederation-rules`, {
    members: [{ stateId: slovenia, unAllowed: false, armyAllowed: false }, { stateId: serbia, armyLimit: 5000 }]
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.json));
  assert.equal((await call('PUT', `/simulations/${game.id}/states/${confederationId}/confederation-rules`, { members: [{ stateId: game.ids['NR Bugarska'] }] })).status, 400);

  const deniedArmy = await call('POST', `/simulations/${game.id}/armies`, { name: 'Teritorijalna odbrana', stateId: slovenia });
  assert.notEqual(deniedArmy.status, 201);
  assert.match(deniedArmy.json.message, /ne dozvoljava ovoj republici sopstvenu vojsku/);
  assert.equal((await call('POST', `/simulations/${game.id}/armies`, { name: 'Srpska vojska', stateId: serbia })).status, 201);
  // Prazna druga vojska je dozvoljena dok je broj vojnika u limitu.
  assert.equal((await call('POST', `/simulations/${game.id}/armies`, { name: 'Druga srpska', stateId: serbia })).status, 201);
  assert.equal(await resolveStateArmyDenial(game.id, serbia), null, 'AI može praviti prazne vojske dok je u limitu vojnika');

  const deniedUn = await call('POST', `/simulations/${game.id}/un/membership-requests`, { stateId: slovenia });
  assert.match(deniedUn.json.message, /članstvo u UN/);
  const [row] = await all('SELECT COUNT(*) AS total FROM simulation_un_membership_requests WHERE simulation_id = ? AND state_id = ?;', [game.id, slovenia]);
  assert.equal(Number(row.total), 0);
});

test('scenario mape nosi pravila konfederacije; nova igra ih upisuje', async () => {
  const names = ['FNR Jugoslavija', 'NR Slovenija', 'NR Bugarska'];
  const members = { memberNames: ['NR Slovenija'] };
  assert.match(normalizeMapScenario({ confederationRules: { 'NR Bugarska': {} } }, names, members).error, /nije članica/);
  assert.match(normalizeMapScenario({ armies: { 'NR Slovenija': [{ name: 'TO' }] }, confederationRules: { 'NR Slovenija': { armyAllowed: false } } }, names, members).error, /nema pravo na vojsku/);
  assert.deepEqual(normalizeMapScenario({ confederationRules: { 'NR Slovenija': { unAllowed: false } } }, names, members).scenario.confederationRules,
    { 'NR Slovenija': { unAllowed: false, armyAllowed: true, armyLimit: null, powerBias: 0, independenceDesire: 40, powerFocus: 'republic', independence: 'open' } });

  const template = getMapTemplate('balkan-1950').template;
  const { states, map } = toCreationPayload(template);
  const scenario = { ...template.scenario, confederationRules: { 'NR Hrvatska': { unAllowed: false, armyAllowed: true, armyLimit: 10000 } } };
  const created = await call('POST', '/maps', { name: 'Balkan pravila', description: '', suggestedStartYear: 1960, states, map, scenario });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const game = await createBalkan(created.json.data.id);
  const [row] = await all('SELECT un_allowed, army_allowed, army_limit FROM simulation_confederation_members WHERE member_state_id = ?;', [game.ids['NR Hrvatska']]);
  assert.deepEqual({ un: Number(row.un_allowed), army: Number(row.army_allowed), limit: Number(row.army_limit) }, { un: 0, army: 1, limit: 10000 });
});
