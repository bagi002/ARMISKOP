import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Prikaz stava clanica na kartici Odnosi (REQ-SW-673).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-stance-view-')), 'sv.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
test.after(() => server.close());

const frontend = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const relationsOf = async (simulationId, stateId) => {
  const response = await fetch(`http://127.0.0.1:${port}/api/simulations/${simulationId}/diplomacy/states/${stateId}`);
  assert.equal(response.status, 200);
  return (await response.json()).data;
};

test('Odnosi: KF i članica dobijaju stav svih članica (bias, želja, snaga, režim, raspored)', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1997', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s2: 0 }
  });
  const byName = Object.fromEntries(simulation.states.map((state) => [state.name, state]));

  const kf = await relationsOf(simulation.id, byName.BiH.id);
  assert.equal(kf.confederationMembership, null);
  assert.equal(kf.confederationMembers.members.length, 2);
  const rs = kf.confederationMembers.members[0];
  assert.equal(rs.name, 'Republika Srpska', 'separatistička članica je prva');
  assert.equal(rs.independenceDesire, 75);
  assert.ok(rs.strength >= 0 && rs.strength <= 100);
  assert.ok(rs.leverageMode);
  assert.equal(rs.stanceLocked, true);
  assert.equal(rs.activeSchedule, undefined, 'raspored se ne šalje u UI');
  assert.equal(rs.schedule, undefined);

  // KF snima pravila: stav clanice ostaje automatski (ne prepisuje se iz forme).
  const saved = await fetch(`http://127.0.0.1:${port}/api/simulations/${simulation.id}/states/${byName.BiH.id}/confederation-rules`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'X-Player-Id': String(simulation.players[0].id) },
    body: JSON.stringify({ members: [{ stateId: byName['Republika Srpska'].id, unAllowed: false, armyAllowed: true, armyLimit: 500, powerBias: 50, independenceDesire: 0 }] })
  });
  assert.equal(saved.status, 200);
  const rsAfter = (await saved.json()).data.members.find((entry) => entry.name === 'Republika Srpska');
  assert.equal(rsAfter.powerBias, -40);
  assert.equal(rsAfter.independenceDesire, 75);
  const goals = await fetch(`http://127.0.0.1:${port}/api/simulations/${simulation.id}/states/${byName['Republika Srpska'].id}/confederation-goals`, {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{"powerBias":0}'
  });
  assert.ok(goals.status >= 400, 'ručni ciljevi članice više ne postoje');

  const member = await relationsOf(simulation.id, byName['Federacija BiH'].id);
  assert.equal(member.confederationMembers.members.length, 2);
  assert.equal(member.confederationMembership.powerBias, 50);
  assert.equal(member.confederationMembership.independenceDesire, 0);
  assert.equal((await relationsOf(simulation.id, byName.Hrvatska.id)).confederationMembers, null);
});

test('UI: opis zona i kartica stava članica', () => {
  const ui = frontend('utils/memberStanceUi.js');
  assert.equal(ui.describeDesire(10).label, 'Lojalna');
  assert.equal(ui.describeDesire(80).label, 'Separatistička');
  assert.equal(ui.formatBias(-40), '-40');
  assert.equal(ui.biasPosition(0), 50);
  assert.equal(ui.describeControl({ hasPlayer: true }).label, 'Igrač');
  assert.equal(ui.describeControl({ hasPlayer: false }).label, 'Vlada države');

  const Card = frontend('components/diplomacy/ConfederationMembersStanceCard.jsx').default;
  const member = {
    stateId: 2, name: 'Republika Srpska', powerBias: -40, independenceDesire: 75, strength: 70, separatism: 83,
    leverageMode: 'ustupci (jaka separatistička članica)', bargainingPower: 42, concessionTier: 'budget', warThresholdShift: -10,
    yearlyRelationDrift: -1, relationToConfederation: -5, hasPlayer: false, stanceLocked: true
  };
  const html = renderInRouter(React.createElement(Card, {
    simulationId: 1, stateId: 2, record: { year: 1997, members: [member] }
  }));
  assert.match(html, /Stav članica/);
  assert.match(html, /Republika Srpska/);
  assert.match(html, /75% · Separatistička/);
  assert.match(html, />Vlada države</);
  assert.doesNotMatch(html, />AI</);
  assert.match(html, /Stalan stav/);
  assert.doesNotMatch(html, /Raspored/);
  assert.match(html, /Ova država/);
  assert.match(html, /1 separatističkih/);
});

test('UI: panel članice bez klizaca i pregled KF', () => {
  const Panel = frontend('components/diplomacy/confederation/MemberConfederationPanel.jsx').default;
  const Overview = frontend('components/diplomacy/confederation/ConfederationOverviewPanel.jsx').default;
  const own = {
    stateId: 2, name: 'Republika Srpska', powerBias: -40, independenceDesire: 75, strength: 70, separatism: 83,
    leverageMode: 'ustupci (jaka separatistička članica)', bargainingPower: 42, concessionTier: 'budget', warThresholdShift: -10,
    yearlyRelationDrift: -1, relationToConfederation: -5, hasPlayer: true, stanceLocked: true
  };
  const membership = {
    confederationId: 1, confederationName: 'BiH', contributionPercent: 50, relationToConfederation: -5,
    unAllowed: false, armyAllowed: true, armyLimit: 500, isUnMember: false, powerBias: -40, independenceDesire: 75,
    nextRightsDemand: { year: 1999, label: 'Januar 1999' }, negotiation: null
  };
  const members = { year: 1997, members: [own] };
  const html = renderInRouter(React.createElement(Panel, { simulationId: 1, stateId: 2, membership, members }));
  assert.doesNotMatch(html, /type="range"/, 'nema klizaca');
  assert.match(html, /stalan stav/);
  assert.doesNotMatch(html, /Raspored|raspored/);
  assert.match(html, /Stav KF prema tebi/);
  assert.match(html, /moć u pregovorima 42%/);
  assert.match(html, /KF sada nudi: samo budžet/);
  assert.match(html, /Zabranjeno od KF/);
  assert.match(html, /Najviše 500 vojnika/);

  const overview = renderInRouter(React.createElement(Overview, { simulationId: 1, stateId: 1, record: members }));
  assert.match(overview, /Najveći rizik/);
  assert.match(overview, /Republika Srpska/);
});
