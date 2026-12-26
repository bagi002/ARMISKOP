import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press, requireFrontend } from '../helpers/frontendDomHarness.js';

const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const Shell = load('components/shell/GameShell.jsx').default;
const TutorialHost = load('components/tutorial/TutorialHost.jsx').default;
const { TutorialProvider } = load('tutorial/TutorialContext.jsx');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { ConfirmProvider } = load('components/ui/ConfirmProvider.jsx');
const { markLobbyEntered, clearLobbyEntered } = load('utils/lobbyEntryUi.js');
const { declineTutorial, readProgress } = load('tutorial/tutorialProgressUi.js');
const { resolveTutorialPresentation, findTutorialTarget } = load('tutorial/tutorialPresentation.js');
const { resolveTutorialSteps } = load('tutorial/tutorialSteps.js');
const useMapEscape = load('hooks/useMapEscape.js').default;
const { Route, Routes } = requireFrontend('react-router-dom');
const { Simulate } = requireFrontend('react-dom/test-utils');
const h = React.createElement;
const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }];
const STATES = [{ id: 3, playerId: 1, name: 'Republika Alfa', budget: 1000 }];
const wait = (ms) => React.act(() => new Promise((resolve) => setTimeout(resolve, ms)));

function MapControls() {
  const [detail, setDetail] = React.useState(false);
  useMapEscape({ hasSelection: detail }, { selection: () => setDetail(false) });
  return h('section', { 'data-tour': 'page-map' },
    h('button', { onClick: () => setDetail(true), 'data-tour': 'map-tools' }, 'Otvori detalj mape'),
    detail ? h('p', null, 'Otvoren detalj') : null
  );
}

async function open(t, { id, mode = 'single_player', page = '', dismiss = false, withTarget = true }) {
  const originalFetch = globalThis.fetch;
  const root = `/simulations/${id}`;
  const seats = mode === 'single_player' ? players.slice(0, 1) : players;
  const simulation = { id, mode, players: seats, states: STATES, armies: [], name: 'Balkanika', turnNumber: 1 };
  const support = [];
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname.slice(4);
    const data = path === root ? simulation
      : path.endsWith('/status') ? { players: seats, proposals: [], turnNumber: 1 }
        : path.endsWith('/finances') ? { state: STATES[0], incomeForecast: { total: 100 }, obligations: { total: 10 } }
          : { pending: [], turnNumber: 1 };
    if (path === '/feedback') {
      support.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ data: { issueNumber: 42, issueType: 'Bug', issueUrl: 'https://example.test/42' } }));
    }
    return new Response(JSON.stringify({ data }));
  };
  if (dismiss) declineTutorial(id);
  if (mode === 'multiplayer') markLobbyEntered(id, 1);
  localStorage.setItem(`armiskop.multiplayer.seat.${id}`, '1');
  const pages = h(Routes, null,
    h(Route, { path: root, element: h('section', { 'data-tour': withTarget ? 'hq' : undefined }, 'Središte scenarija') }),
    h(Route, { path: `${root}/map`, element: h(MapControls) }),
    h(Route, { path: '/simulations', element: h('p', null, 'Biblioteka partija') }));
  const view = await mount(h(ConfirmProvider, null, h(MultiplayerProvider, { simulationId: id },
    h(TutorialProvider, { simulationId: id }, h(Shell, { simulationId: id }, pages, h(TutorialHost)))
  )), { path: root + page });
  t.after(async () => {
    await view.unmount();
    clearLobbyEntered(id, 1);
    globalThis.fetch = originalFetch;
    localStorage.removeItem(`armiskop.multiplayer.seat.${id}`);
    localStorage.removeItem(`armiskop:tutorial:v1:${id}`);
  });
  return { view, support };
}

const dialog = (id) => document.body.querySelector(`[aria-label="${id}"]`);
const pausePanel = (view) => view.container.querySelector('.gs-pause-panel');

test('Esc zatvara detalj mape prije pauze i vraća fokus otvaraču', async (t) => {
  const { view } = await open(t, { id: 646, page: '/map', dismiss: true });
  const opener = findButton(view.container, 'Otvori detalj mape');
  await click(opener);
  await press('Escape');
  assert.doesNotMatch(view.container.textContent, /Otvoren detalj/);
  assert.equal(pausePanel(view), null);
  assertSameNode(document.activeElement, opener);
  await press('Escape');
  assert.ok(pausePanel(view));
  assert.equal(document.activeElement.getAttribute('data-menu-key'), 'resume');
  await press('Escape');
  assert.equal(pausePanel(view), null);
  assertSameNode(document.activeElement, opener);

  const toolbarPause = view.container.querySelector('.gs-pause-button');
  await click(toolbarPause);
  await click(findButton(pausePanel(view), 'Nastavi'));
  assertSameNode(document.activeElement, toolbarPause);
});

test('MP pauza čuva nacrt podrške i zadržava ulaz u Biblioteku', async (t) => {
  const { view, support } = await open(t, { id: 647, mode: 'multiplayer', page: '/map', dismiss: true });
  await click(view.container.querySelector('.gs-pause-button'));
  assert.match(pausePanel(view).textContent, /Mrežna partija ostaje aktivna/);
  await click(findButton(pausePanel(view), 'Podrška'));
  const title = () => pausePanel(view).querySelector('[name="feedback-title"]');
  await React.act(async () => {
    title().value = 'Problemi s prikazom';
    Simulate.change(title());
  });
  await press('Escape');
  assert.equal(document.activeElement.getAttribute('data-menu-key'), 'support');
  await click(findButton(pausePanel(view), 'Podrška'));
  assert.equal(title().value, 'Problemi s prikazom');
  assert.match(pausePanel(view).textContent, /\/simulations\/647\/map/);
  await React.act(async () => {
    const problem = pausePanel(view).querySelector('[name="feedback-problem"]');
    problem.value = 'Panel ostaje otvoren.';
    Simulate.change(problem);
  });
  await React.act(async () => Simulate.submit(pausePanel(view).querySelector('form')));
  assert.equal(support.at(-1).title, 'Problemi s prikazom');
  assert.equal(support.at(-1).pagePath, '/simulations/647/map');
  assert.match(pausePanel(view).textContent, /Issue #42/);
  await click(findButton(pausePanel(view), 'Nazad'));
  await click(findButton(pausePanel(view), 'Učitaj partiju'));
  assert.equal(view.location.pathname, '/simulations');
  assert.equal(pausePanel(view), null);
});

test('prvi SP obilazak na Komandnom stolu ostavlja jasan korak kad cilj nedostaje', async (t) => {
  const { view } = await open(t, { id: 648, withTarget: false });
  const offer = dialog('Želiš li tutorijal?');
  assert.match(offer.textContent, /gornjeg komandnog menija/);
  await click(findButton(offer, 'Pokreni obilazak'));
  await wait(3700);
  const spotlight = document.body.querySelector('.tutorial-root');
  assert.equal(spotlight.getAttribute('data-ui-style'), 'komanda');
  assert.match(spotlight.textContent, /kontrola trenutno nije dostupna/);
  assert.equal(readProgress(648).stepId, 'welcome');
  await click(findButton(spotlight, 'Dalje'));
  assert.equal(readProgress(648).stepId, 'hud');
  await press('Escape');
  assert.equal(pausePanel(view), null);
  await click(findButton(dialog('Preskočiti tutorijal?'), 'Preskoči'));
  assert.equal(readProgress(648).status, 'skipped');
  assertSameNode(document.body.querySelector('.tutorial-root'), null);
});

test('prvi MP ulaz nudi obilazak, a na nastavku se otvara iz pauze', async (t) => {
  const { view } = await open(t, { id: 649, mode: 'multiplayer' });
  await click(findButton(dialog('Želiš li tutorijal?'), 'Ne, hvala'));
  assert.equal(readProgress(649).status, 'declined');
  assert.equal(dialog('Želiš li tutorijal?'), null);
  await click(view.container.querySelector('.gs-pause-button'));
  await click(findButton(pausePanel(view), 'Tutorijal'));
  assert.equal(dialog('Želiš li tutorijal?'), null);
  await click(findButton(document.body.querySelector('.tutorial-root'), 'Preskoči'));
  await click(findButton(dialog('Preskočiti tutorijal?'), 'Preskoči'));
  assert.equal(readProgress(649).status, 'skipped');
});

test('migrirani i postojeći prikaz biraju stvarne kontrole i odgovarajući tekst', async (t) => {
  const { view } = await open(t, { id: 650, page: '/map', dismiss: true });
  const step = resolveTutorialSteps('play').find(({ id }) => id === 'map-tools');
  const legacy = resolveTutorialPresentation(step, { shellDesk: true, moduleDesk: false });
  const current = resolveTutorialPresentation(step, { shellDesk: true, moduleDesk: true });
  assert.match(current.body, /Meni „Sloj“/);
  assert.notEqual(current.body, legacy.body);
  assert.equal(findTutorialTarget(legacy), findButton(view.container, 'Otvori detalj mape'));
  assert.equal(findTutorialTarget(current), null);
  const statistics = resolveTutorialSteps('play').find(({ id }) => id === 'page-statistics');
  assert.equal(resolveTutorialPresentation(statistics, { moduleDesk: true }).routeSuffix, '/statistics?tab=states');
  assert.equal(resolveTutorialPresentation(statistics).routeSuffix, '/statistics');
});
