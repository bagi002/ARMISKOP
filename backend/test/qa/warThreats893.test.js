import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { assessThreat, compareStrength, suggestStep } from '../../../shared/diplomacy/index.js';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Ratovi u miru: prijetnje, saveznici i ugovori koji ističu (REQ-SW-1441, Issue #893).
const { getStateThreatsRecord } = await import('../../src/services/diplomacy/threatService.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Wars = load('pages/SimulationWarsPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const { clearScreenMemory } = load('utils/screenMemory.js');
const h = React.createElement;

test('ocjena: prvo odnos, pa javna snaga; nepoznata snaga ne ulazi, a savez i pakt je spuštaju', () => {
  const level = (relation, points, extra = {}) => assessThreat({ relation, points, ownPoints: 100, ...extra }).level;
  assert.equal(level(-60, 100), 'high');
  assert.equal(level(-42, 200), 'high');
  assert.equal(level(-42, 100), 'medium');
  assert.equal(level(-42, null), 'medium', 'nepoznata snaga ne mijenja ocjenu');
  assert.equal(level(0, 300), 'medium');
  assert.equal(level(60, 300), 'low');
  assert.equal(level(-42, 100, { treatyKinds: ['non_aggression'] }), 'low');
  assert.equal(level(-42, 100, { treatyKinds: ['trade'] }), 'medium');
  assert.equal(level(60, 1, { isAtWar: true }), 'war');
  assert.deepEqual([300, 200, 130, 100, 60, 40, 5].map((points) => compareStrength(points, 100).label),
    ['višestruko jača', 'duplo jača', 'jača', 'slične snage', 'slabija', 'duplo slabija', 'višestruko slabija']);
  assert.equal(compareStrength(null, 100).label, 'snaga nije poznata');
  assert.equal(compareStrength(5, 0).label, 'jača');
});

test('korak: pakt dok je odnos podnošljiv, odbrana uz neprijateljstvo ili rat, ništa uz dobar odnos', () => {
  const step = (options) => suggestStep(assessThreat({ points: 100, ownPoints: 100, ...options }));
  assert.equal(step({ relation: -20 }), 'pact');
  assert.equal(step({ relation: -80 }), 'defense');
  assert.equal(step({ relation: 30, isAtWar: true }), 'defense');
  assert.equal(step({ relation: 30 }), null);
  assert.equal(step({ relation: -5, treatyKinds: ['non_aggression'] }), null);
  assert.equal(suggestStep(undefined), null);
});

test('server: susjed sa odnosom i sporazumima, savez bez roka i ugovori u naredna četiri poteza', async () => {
  const id = await createEconomySimulation();
  const [own, other] = [await stateIdByName(id, 'Sever'), await stateIdByName(id, 'Jug')];
  await run('DELETE FROM simulation_relations WHERE simulation_id = ?;', [id]);
  await setRelationValue(id, own, other, -42, 0);
  const treaty = (kind, end) => run(
    "INSERT INTO simulation_treaties (simulation_id, kind, state_a_id, state_b_id, terms_json, start_turn, end_turn, status) VALUES (?, ?, ?, ?, '{}', 0, ?, 'active');",
    [id, kind, other, own, end]
  );
  const before = await getStateThreatsRecord(id, own);
  const threat = before.threats.find((entry) => entry.stateId === other);
  assert.equal(threat.relation, -42);
  assert.equal(threat.relationLevel, 'cold');
  assert.ok(threat.isNeighbor);
  assert.ok(!before.threats.some((entry) => entry.stateId === own));
  assert.deepEqual([before.allies, before.expiring], [[], []]);
  await treaty('alliance', null);
  await treaty('trade', before.turnNumber + 3);
  await treaty('passage', before.turnNumber + 30);
  const after = await getStateThreatsRecord(id, own);
  assert.deepEqual(after.allies.map((entry) => [entry.stateId, entry.turnsLeft]), [[other, null]]);
  assert.deepEqual(after.expiring.map((entry) => [entry.kind, entry.turnsLeft]), [['trade', 3]]);
  assert.ok(after.threats.find((entry) => entry.stateId === other).isProtected);
  await assert.rejects(getStateThreatsRecord(id, 999999), { statusCode: 404 });
});

const STATE = { id: 3, playerId: 1, name: 'Alfa' };
const THREATS = {
  turnNumber: 4, stateId: 3, ownPoints: 100, step: 'pact', allies: [{ id: 1, kind: 'alliance', stateId: 5, name: 'Gama', turnsLeft: null, relation: 55 }],
  expiring: [{ id: 2, kind: 'trade', stateId: 6, name: 'Delta', turnsLeft: 2 }],
  threats: [{ stateId: 4, name: 'Beta', relation: -42, points: null, isNeighbor: true, agreements: [], ...assessThreat({ relation: -42, points: null, ownPoints: 100 }) }]
};
const WAR = { id: 9, name: 'Granični rat', status: 'active', participants: [], sideAName: 'Beta', sideBName: 'Delta', startYear: 1950, startMonth: 1 };

async function open(t, { wars = [], threats = THREATS, path = '/simulations/893/wars', seat = '1' } = {}) {
  const before = globalThis.fetch;
  localStorage.setItem('armiskop.multiplayer.seat.893', seat);
  const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }];
  const simulation = { id: 893, mode: 'multiplayer', players, states: [STATE, { id: 4, name: 'Beta' }] };
  globalThis.fetch = async (url) => {
    const address = new URL(url).pathname.slice(4);
    const data = address.endsWith('/threats') ? threats : address.endsWith('/wars') ? { simulation, metrics: {}, participantOptions: [{}, {}], wars }
      : address.endsWith('/status') ? { players, proposals: [] } : simulation;
    return new Response(JSON.stringify({ data }));
  };
  clearScreenMemory();
  const view = await mount(h(MultiplayerProvider, { simulationId: 893 }, h(Routes, null, h(Route, { path: '/simulations/:simulationId/wars', element: h(Wars) }))), { path });
  t.after(async () => { await view.unmount(); localStorage.removeItem('armiskop.multiplayer.seat.893'); globalThis.fetch = before; });
  return view;
}

test('u miru se ekran otvara na prijetnjama sa razlogom, a arhiva ostaje dostupna', async (t) => {
  const view = await open(t, { wars: [{ ...WAR, status: 'completed', name: 'Stari rat', endYear: 1951, endMonth: 2 }] });
  const text = view.container.textContent;
  assert.match(text, /Umjerena prijetnja/);
  assert.match(text, /odnos −42 · snaga nije poznata/);
  assert.match(text, /savez, bez roka · odnos \+55/);
  assert.match(text, /Trgovinski sporazum, ističe za 2 poteza/);
  assert.equal(findButton(view.container, 'Ponudi pakt').getAttribute('href'), '/simulations/893/states/3?tab=relations&with=4&section=treaties');
  assert.match(findButton(view.container, 'Dosije').getAttribute('href'), /states\/4\?from=/);
  await click(findButton(view.container, 'Aktivni'));
  assert.match(view.location.search, /tab=active/);
  assert.match(view.container.textContent, /Nema aktivnih ratova/);
  await click(findButton(view.container, 'Arhiva'));
  assert.match(view.container.textContent, /Stari rat/);
});

test('uz rat ekran ostaje registar, prijetnje su kartica, a posmatrač ih nema', async (t) => {
  const view = await open(t, { wars: [WAR] });
  assert.ok(view.container.querySelector('[data-war-id="9"]'));
  await click(findButton(view.container, 'Prijetnje'));
  assert.match(view.location.search, /tab=threats/);
  assert.match(view.container.textContent, /Susjedi po opasnosti/);
});

test('bez susjeda i bez države postoji smisleno prazno stanje', async (t) => {
  const view = await open(t, { threats: { ...THREATS, threats: [], allies: [], expiring: [], step: null } });
  assert.match(view.container.textContent, /Nema susjeda/);
  assertSameNode(findButton(view.container, 'Ponudi pakt'), null);
  await view.unmount();
  view.unmount = async () => {};
  const watcher = await open(t, { seat: '2', path: '/simulations/893/wars?tab=threats' });
  assertSameNode(findButton(watcher.container, 'Prijetnje'), null);
  assert.match(watcher.container.textContent, /Nema aktivnih ratova/);
});
