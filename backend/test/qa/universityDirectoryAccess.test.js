import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, findButton, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { renderInRouter, requireFrontend } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1194 (Issue #567): imenik univerziteta nudi link samo za grad koji server dozvoljava, a iz grada postoji
// povratak na isti filtrirani imenik.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Table = load('components/education/UniversitiesWorldTable.jsx').default;
const Cards = load('components/education/UniversityWorldCards.jsx').default;
const CityHeader = load('components/CityHeader.jsx').default;
const SimulationCityPage = load('pages/SimulationCityPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { writeSeat } = load('utils/multiplayerSeat.js');
const { Route, Routes } = requireFrontend('react-router-dom');

const DIRECTORY = '/simulations/4/universities?q=grad&sort=name';
const FROM = `from=${encodeURIComponent(DIRECTORY)}`;
const university = (id, name, stateId) => ({
  id, name, stateId, cityId: id * 10, cityName: `Grad ${name}`, stateName: `Država ${stateId}`, level: 1, progressPercent: 10,
  profile: 'efficiency', expectedGraduates: 1, activeGraduates: 2, upkeep: 100, isClosed: false
});
const UNIVERSITIES = [university(1, 'Moj', 1), university(2, 'Tuđi', 2), university(3, 'Članica', 3)];
const SIMULATION = {
  id: 4, name: 'Proba', mode: 'multiplayer', players: [{ id: 7, name: 'Ana' }, { id: 8, name: 'Ivo' }], armies: [],
  states: [
    { id: 1, name: 'Srbija', playerId: 7 }, { id: 2, name: 'Grčka', playerId: 8 },
    { id: 3, name: 'Crna Gora', playerId: null, confederationId: 5 }, { id: 5, name: 'Federacija', playerId: 7, isConfederation: true }
  ]
};

async function openDirectory(t, Component) {
  writeSeat(4, 7);
  const answer = holdFetch();
  const props = { simulationId: '4', universities: UNIVERSITIES, sort: 'name', direction: 'asc', returnTo: DIRECTORY, onSortChange() {} };
  const view = await mount(React.createElement(MultiplayerProvider, { simulationId: '4' }, React.createElement(Component, props)));
  t.after(async () => {
    await view.unmount();
    writeSeat(4, null);
  });
  await answer('GET', '/simulations/4', { data: SIMULATION });
  return view.container;
}
const cityLinks = (container) => container.querySelectorAll('a').map((link) => link.getAttribute('href')).filter((href) => href.includes('/cities/'));

test('tabela: link samo za svoj grad i grad članice konfederacije koju igrač vodi', async (t) => {
  const container = await openDirectory(t, Table);
  assert.deepEqual(cityLinks(container).sort(), [
    `/simulations/4/cities/10?${FROM}`,
    `/simulations/4/cities/10?tab=universities&university=1&${FROM}`,
    `/simulations/4/cities/30?payer=confederation&${FROM}`,
    `/simulations/4/cities/30?tab=universities&university=3&payer=confederation&${FROM}`
  ]);
  assert.doesNotMatch(container.textContent, /Samo pregled/, 'pored imena nema oznake pristupa (Issue #751)');
});

test('kartice: tuđi univerzitet je informativan, bez linka', async (t) => {
  const container = await openDirectory(t, Cards);
  assert.deepEqual(cityLinks(container), [
    `/simulations/4/cities/10?tab=universities&university=1&${FROM}`,
    `/simulations/4/cities/30?tab=universities&university=3&payer=confederation&${FROM}`
  ]);
  assert.doesNotMatch(container.textContent, /Samo pregled/, 'pored imena nema oznake pristupa (Issue #751)');
});

test('zaglavlje grada na svakoj kartici vraća na isti filtrirani imenik', () => {
  const city = { id: 10, name: 'Niš', stateId: 1, stateName: 'Srbija', population: 1000 };
  const render = (query) => renderInRouter(
    React.createElement(CityHeader, { simulationId: '4', simulationName: 'Proba', city, budget: null }), `/simulations/4/cities/10?${query}`
  );
  const href = DIRECTORY.replace('&', '&amp;');
  assert.ok(render(FROM).includes(`href="${href}">Nazad na univerzitete`));
  assert.ok(render(`tab=factories&${FROM}`).includes(`href="${href}">Nazad na univerzitete`));
  assert.doesNotMatch(render(''), /Nazad na/);
  assert.doesNotMatch(render('from=%2Fsimulations%2F9%2Funiversities'), /Nazad na/);
  assert.match(render('from=%2Fsimulations%2F4%2Fcities%3Fq%3Dni'), /href="\/simulations\/4\/cities\?q=ni">Gradovi/);
});

test('greška učitavanja grada vraća na imenik iz kojeg je grad otvoren', async (t) => {
  for (const [query, href, label] of [
    [`?${FROM}`, DIRECTORY, 'Nazad na univerzitete'],
    ['', '/simulations/4/cities', 'Nazad na gradove']
  ]) {
    const answer = holdFetch();
    const view = await mount(React.createElement(Routes, null, React.createElement(Route, {
      path: '/simulations/:simulationId/cities/:cityId', element: React.createElement(SimulationCityPage)
    })), { path: `/simulations/4/cities/20${query}` });
    t.after(view.unmount);
    await answer('GET', '/simulations/4/cities/20', { message: 'Ovo nije tvoj grad.' }, 403);
    assert.equal(findButton(view.container, label)?.getAttribute('href'), href);
  }
});
