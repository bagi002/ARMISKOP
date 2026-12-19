import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, holdFetch, loadFrontendModule, mount } from './frontendDomHarness.js';

// REQ-SW-1221 (Issue #594): registar gradova otvara isto što i server: svoj grad i grad članice konfederacije koju
// igrač vodi (kao grad konfederacije, ?payer=confederation); ostali gradovi su "Samo pregled".
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url)));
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

test('registar gradova: link za svoj grad i grad članice moje konfederacije, ostalo Samo pregled', async (t) => {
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
  assert.equal(view.container.textContent.split('Samo pregled').length - 1, 1);
});
