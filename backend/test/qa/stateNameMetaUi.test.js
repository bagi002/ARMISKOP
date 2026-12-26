import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { countConfederationMembers, describeStateMeta } from '../../../frontend/src/utils/stateNameMetaUi.js';

// Issue #749 (REQ-SW-1317): pored imena države nema oznaka; konfederacija, članstvo i ko vodi državu su red teksta ispod.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const SimulationStatesTable = load('components/SimulationStatesTable.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { writeSeat } = load('utils/multiplayerSeat.js');

const STATES = [
  { id: 1, name: 'SFR Jugoslavija', isConfederation: true, points: 900 },
  { id: 2, name: 'SR Srbija', confederationId: 1, confederationName: 'SFR Jugoslavija', points: 300, playerId: 7 },
  { id: 3, name: 'SR Hrvatska', confederationId: 1, confederationName: 'SFR Jugoslavija', points: 200 },
  { id: 4, name: 'Mađarska', points: 100 }
];
const SIMULATION = {
  id: 4, name: 'Balkanika', mode: 'single_player', players: [{ id: 7, name: 'Ana' }], armies: [],
  states: STATES.map(({ id, name, playerId = null, isConfederation = false, confederationId = null }) => ({ id, name, playerId, isConfederation, confederationId }))
};

test('red ispod imena: konfederacija sa brojem članica, članica, tvoja država', () => {
  const counts = countConfederationMembers(STATES);
  assert.equal(counts.get('1'), 2);
  assert.equal(describeStateMeta(STATES[0], { memberCount: 2 }), 'Konfederacija · 2 članice');
  assert.equal(describeStateMeta(STATES[0], { memberCount: 6 }), 'Konfederacija · 6 članica');
  assert.equal(describeStateMeta(STATES[1], { isMine: true }), 'Članica: SFR Jugoslavija · Tvoja država');
  assert.equal(describeStateMeta(STATES[3], { owner: { name: 'Ivo' } }), 'Igrač Ivo');
  assert.equal(describeStateMeta(STATES[3], { isAi: true }), 'Vodi AI');
  assert.equal(describeStateMeta(STATES[3]), '');
});

test('tabela država: pored imena nema oznaka, a pripadnost i vlasništvo su tekst ispod imena', async (t) => {
  writeSeat(4, 7);
  const answer = holdFetch();
  const table = React.createElement(SimulationStatesTable, {
    states: STATES, allStates: STATES, searchParams: new URLSearchParams('order=points:desc'), setSearchParams() {},
    detailPath: (state) => `/simulations/4/states/${state.id}`, onStateOpen() {}
  });
  const view = await mount(React.createElement(MultiplayerProvider, { simulationId: '4' }, table), { path: '/simulations/4/states' });
  t.after(async () => {
    await view.unmount();
    writeSeat(4, null);
  });
  await answer('GET', '/simulations/4', { data: SIMULATION });

  const cells = view.container.querySelectorAll('.state-name-cell');
  assert.equal(cells.flatMap((cell) => [...cell.querySelectorAll('.ui-chip'), ...cell.querySelectorAll('.state-badge')]).length, 0,
    'pored imena nema oznaka ni obojenih oznaka konfederacije');
  const meta = Object.fromEntries(cells.map((cell) => [
    cell.querySelector('a').textContent, cell.querySelector('.state-name-meta')?.textContent ?? ''
  ]));
  assert.deepEqual(meta, {
    'SFR Jugoslavija': 'Konfederacija · 2 članice',
    'SR Srbija': 'Članica: SFR Jugoslavija · Tvoja država',
    'SR Hrvatska': 'Članica: SFR Jugoslavija',
    'Mađarska': ''
  });
  assert.doesNotMatch(view.container.textContent, /Samo pregled|Diplomatski pregled/);
});
