import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1221 (Issue #594): registar gradova otvara isto što i server: svoj grad i grad članice konfederacije koju
// igrač vodi (kao grad konfederacije, ?payer=confederation); ostali gradovi su red bez linka.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const SimulationCitiesTable = load('components/SimulationCitiesTable.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { CityReturnProvider } = load('context/ConfederationViewContext.jsx');
const { writeSeat } = load('utils/multiplayerSeat.js');

const REGISTRY = '/simulations/4/cities?mine=1';
const FROM = `from=${encodeURIComponent(REGISTRY)}`;
const city = (id, name, stateId) => ({
  id, name, stateId, stateName: `Država ${stateId}`, population: 1000 * id, infrastructure: 1, unemploymentPercent: 5,
  factoryCount: 0, factoryLevelTotal: 0, projectedTaxIncome: 0, projectedFactoryIncome: 0, lastChange: 0
});
const CITIES = [city(1, 'Moj', 1), city(2, 'Tuđi', 2), city(3, 'Članica', 3)];
const SIMULATION = {
  id: 4, name: 'Proba', mode: 'multiplayer', players: [{ id: 7, name: 'Ana' }, { id: 8, name: 'Ivo' }], armies: [],
  states: [
    { id: 1, name: 'Srbija', playerId: 7 }, { id: 2, name: 'Grčka', playerId: 8 },
    { id: 3, name: 'Crna Gora', playerId: null, confederationId: 5 }, { id: 5, name: 'Federacija', playerId: 7, isConfederation: true }
  ]
};

test('registar gradova: link za svoj grad i grad članice moje konfederacije, ostali gradovi bez linka', async (t) => {
  writeSeat(4, 7);
  const answer = holdFetch();
  const table = React.createElement(SimulationCitiesTable, { simulationId: '4', cities: CITIES, showState: false });
  const view = await mount(React.createElement(MultiplayerProvider, { simulationId: '4' },
    React.createElement(CityReturnProvider, { returnTo: REGISTRY }, table)), { path: REGISTRY });
  t.after(async () => {
    await view.unmount();
    writeSeat(4, null);
  });
  await answer('GET', '/simulations/4', { data: SIMULATION });
  const links = view.container.querySelectorAll('a').map((link) => link.getAttribute('href')).filter((href) => href.includes('/cities/'));
  assert.deepEqual(links.sort(), [`/simulations/4/cities/1?${FROM}`, `/simulations/4/cities/3?payer=confederation&${FROM}`]);
  assert.doesNotMatch(view.container.textContent, /Samo pregled/, 'pored imena grada nema oznake pristupa (Issue #750)');
});

test('pored imena grada je samo znak glavnog grada; okupacija i fabrike koje padaju su u svojim kolonama (Issue #750)', async (t) => {
  writeSeat(4, 7);
  const answer = holdFetch();
  const cities = [
    { ...city(1, 'Prijestonica', 1), isCapital: true, factoryCount: 2, factoryLevelTotal: 3, decliningFactoryCount: 1 },
    { ...city(3, 'Zauzet', 3), isOccupied: true, occupiedFromStateName: 'Grčka', projectedTaxIncome: 1000 }
  ];
  const table = React.createElement(SimulationCitiesTable, { simulationId: '4', cities, showState: false });
  const view = await mount(React.createElement(MultiplayerProvider, { simulationId: '4' },
    React.createElement(CityReturnProvider, { returnTo: REGISTRY }, table)), { path: REGISTRY });
  t.after(async () => {
    await view.unmount();
    writeSeat(4, null);
  });
  await answer('GET', '/simulations/4', { data: SIMULATION });
  const names = view.container.querySelectorAll('.dossier-cell-name');
  assert.equal(names.flatMap((cell) => cell.querySelectorAll('.ui-chip')).length, 0, 'pored imena nema oznaka');
  const marks = view.container.querySelectorAll('.city-capital-mark');
  assert.equal(marks.length, 1);
  assert.equal(marks[0].getAttribute('aria-label'), 'Glavni grad');
  const rows = view.container.querySelectorAll('tr').filter((row) => row.querySelector('.dossier-cell-name'));
  const capitalRow = rows.find((row) => row.textContent.includes('Prijestonica'));
  const occupiedRow = rows.find((row) => row.textContent.includes('Zauzet'));
  assert.match(capitalRow.textContent, /1 pada/);
  assert.match(occupiedRow.textContent, /Okupiran/);
  assert.doesNotMatch(occupiedRow.querySelector('.dossier-cell-name').textContent, /Okupiran/);
  assert.doesNotMatch(view.container.textContent, /Univerzitet/, 'bez showUniversities kolona ostaje skrivena');
});
