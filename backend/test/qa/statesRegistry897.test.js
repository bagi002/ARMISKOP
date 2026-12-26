import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import { buildStateRows } from '../../../frontend/src/utils/statesRegistry/statesTree.js';
import { buildStandings } from '../../../frontend/src/utils/statesRegistry/statesStanding.js';

// Registar država: šest kolona i republike pod konfederacijom (REQ-SW-1442, Issue #897).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const States = load('pages/SimulationStatesPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;
const state = (id, name, points, extra = {}) => ({ id, name, points, population: id * 1000, territoryKm2: 100, startingBudgetEur: 9040, activeSoldierCount: 0, tankCount: id === 2 ? 43 : 0, ...extra });
const STATES = [
  state(1, 'Alfa', 50, { playerId: 1 }), state(2, 'Beta', 90), state(5, 'Savez zemalja', 70, { isConfederation: true }),
  state(6, 'Republika Šuma', 5, { confederationId: 5, confederationName: 'Savez zemalja' }), state(7, 'Republika Žito', 200, { confederationId: 5, confederationName: 'Savez zemalja' })
];
const RELATIONS = {
  turnNumber: 6, relations: [{ stateId: 2, name: 'Beta', value: -62, warIds: [3] }, { stateId: 5, name: 'Savez zemalja', value: 20 }, { stateId: 6, name: 'Republika Šuma', value: 0 }],
  treaties: [{ id: 1, kind: 'non_aggression', status: 'active', stateAId: 1, stateBId: 5, endTurn: 20 }]
};
const root = '/simulations/897';

async function open(t, { query = '', mode = 'multiplayer', stored = {} } = {}) {
  const before = globalThis.fetch;
  const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Ivo' }];
  const simulation = { id: 897, mode, name: 'Partija', states: STATES, players, armies: [], turnNumber: 6 };
  localStorage.setItem('armiskop.multiplayer.seat.897', '1');
  Object.entries(stored).forEach(([key, value]) => localStorage.setItem(key, value));
  globalThis.fetch = async (url) => {
    const address = new URL(url).pathname.slice(4);
    const data = address === root ? simulation : address.endsWith('/status') ? { players, proposals: [] } : address.endsWith('/diplomacy/states/1') ? RELATIONS : {};
    return new Response(JSON.stringify({ data }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 897 }, h(Routes, null, h(Route, { path: '/simulations/:simulationId/states', element: h(States) }))), { path: `${root}/states${query}` });
  view.close = async () => {
    await view.unmount();
    view.unmount = async () => {};
    globalThis.fetch = before;
  };
  t.after(async () => {
    await view.close();
    ['armiskop.multiplayer.seat.897', 'armiskop.states-details', 'armiskop.states-open.897'].forEach((key) => localStorage.removeItem(key));
  });
  return view;
}
const headers = (view) => view.container.querySelector('.states-table').querySelectorAll('th').filter((cell) => cell.getAttribute('scope') === 'col').map((cell) => cell.textContent);
const ids = (view) => view.container.querySelectorAll('[data-world-entry]').map((row) => Number(row.getAttribute('data-world-entry')));

test('sortiranje ne razdvaja republike od konfederacije, a važi i unutar grupe', () => {
  const columns = [{ key: 'points' }, { key: 'name' }];
  const rows = (sort, openIds = new Set(['5'])) => buildStateRows({ rows: STATES, all: STATES, columns, sort, openIds }).map(({ id }) => id);
  assert.deepEqual(rows({ key: 'points', direction: 'desc' }), [2, 5, 7, 6, 1]);
  assert.deepEqual(rows({ key: 'points', direction: 'asc' }), [1, 5, 6, 7, 2]);
  assert.deepEqual(rows({ key: 'points', direction: 'desc' }, new Set()), [2, 5, 1]);
  const orphan = buildStateRows({ rows: [STATES[3]], all: STATES, columns, sort: { key: 'name', direction: 'asc' } });
  assert.deepEqual(orphan.map(({ id }) => id), [6], 'republika bez konfederacije u spisku stoji samostalno');
});

test('odnos i status dolaze iz zapisa Odnosa', () => {
  const standings = buildStandings(RELATIONS, 1);
  assert.deepEqual([standings.get('2').text, standings.get('2').status.label], ['−62', 'U ratu']);
  assert.equal(standings.get('5').status.label, 'Pakt o nenapadanju');
  assert.equal(standings.get('6').status.label, 'Bez sporazuma');
  assert.equal(buildStandings(null, 1).size, 0);
});

test('igrač ima šest kolona, a budžet i vojska se dodaju i pamte', async (t) => {
  const view = await open(t);
  assert.deepEqual(headers(view), ['Država', 'Stanovništvo', 'Teritorija', 'Vojna snaga', 'Odnos prema meni', 'Status']);
  assert.deepEqual(ids(view), [2, 5, 1]);
  assert.match(view.container.querySelector('[data-world-entry="2"]').textContent, /−62Neprijateljski.*U ratu/);
  assert.match(view.container.querySelector('[data-world-entry="1"]').textContent, /Moja država/);
  await click(findButton(view.container, 'Prikaži budžet i vojsku'));
  assert.equal(headers(view).length, 15);
  assert.ok(headers(view).includes('Budžet') && headers(view).includes('Tenkovi'));
  assert.equal(view.container.querySelector('[data-world-entry="1"]').querySelectorAll('td').at(-1).textContent, '–0', 'nula je crtica za oko, a nula za čitač');
  await click(view.container.querySelector('.ks-state-toggle'));
  assert.deepEqual(ids(view), [2, 5, 7, 6, 1]);
  await view.close();
  const again = await open(t);
  assert.equal(headers(again).length, 15);
  assert.deepEqual(ids(again), [2, 5, 7, 6, 1]);
});

test('pretraga bez kvačica nalazi sklopljenu republiku, otvara grupu i bira nju', async (t) => {
  const view = await open(t, { query: '?q=suma' });
  assert.deepEqual(ids(view), [5, 6]);
  assert.equal(view.container.querySelector('.ks-state-toggle').getAttribute('aria-expanded'), 'true');
  assert.match(view.container.querySelector('.ks-world-directory-preview').textContent, /Republika Šuma/);
  assert.match(view.container.querySelector('[role="status"]').textContent, /1 od 5 država/);
});

test('adresa sa republikom otvara njenu grupu, a GM vidi sve kolone', async (t) => {
  const linked = await open(t, { query: '?entry=7' });
  assert.equal(linked.container.querySelector('[data-world-entry="7"]').getAttribute('aria-current'), 'true');
  await linked.close();
  const gm = await open(t, { mode: 'gm' });
  assert.equal(headers(gm).length, 13);
  assert.ok(!headers(gm).includes('Odnos prema meni'));
  assertSameNode(findButton(gm.container, 'Prikaži budžet i vojsku'), null);
  assert.deepEqual(ids(gm), [2, 5, 7, 6, 1]);
});
