import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press, requireFrontend } from '../helpers/frontendDomHarness.js';

// REQ-SW-1446 (Issue #908): ponuda tutorijala jednom, nastavak obilaska i znak „?“ za otvoreni ekran.
const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const { resolveScreenHelp } = load('tutorial/screenHelp.js');
const { resolveTutorialSteps } = load('tutorial/tutorialSteps.js');
const progress = load('tutorial/tutorialProgressUi.js');
const Shell = load('components/shell/GameShell.jsx').default;
const TutorialHost = load('components/tutorial/TutorialHost.jsx').default;
const { TutorialProvider } = load('tutorial/TutorialContext.jsx');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { ConfirmProvider } = load('components/ui/ConfirmProvider.jsx');
const { Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;
const wait = (ms) => React.act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const ids = (path, extra = {}) => {
  const [pathname, search = ''] = path.split('?');
  return resolveScreenHelp({ simulationId: '7', pathname: `/simulations/7${pathname}`, search: search && `?${search}`, ownedStates: [{ id: 3 }], ...extra }).map(({ id }) => id);
};

test('svaki ekran objašnjava samo sebe, a ekran bez koraka nema objašnjenje', () => {
  assert.deepEqual(ids(''), ['hq-hero', 'hq-my-state', 'hq-feed', 'hq-map']);
  assert.deepEqual(ids('/map'), ['page-map', 'map-tools', 'map-legend']);
  assert.deepEqual(ids('/market?view=tenders'), ['page-market']);
  assert.deepEqual([ids('/states/3'), ids('/states/3?tab=education'), ids('/states/3?tab=armies')], [['help-overview'], ['help-people'], ['help-defense']]);
  assert.deepEqual(ids('/factories'), ['page-factories'], 'igrač dobija opis i kad ga njegov obilazak ne sadrži');
  assert.deepEqual(ids('/cities', { ownedStates: [] }), ['page-cities-gm']);
  for (const path of ['/armies/5', '/cities/8', '/wars/2/battles/3', '/states/9', '/states/3?tab=uprising']) assert.deepEqual(ids(path), [], path);
  assert.deepEqual(ids('/states/9', { navProfile: 'full' }), ['help-overview']);
  assert.deepEqual(resolveScreenHelp({ simulationId: '7', pathname: '/simulations' }), []);
});

test('prikazana ponuda je zapamćena, a preskočen obilazak pamti korak', () => {
  const steps = resolveTutorialSteps('play');
  assert.equal(progress.shouldOfferTutorial('81'), true);
  progress.markOffered('81');
  assert.equal(progress.shouldOfferTutorial('81'), false);
  assert.equal(progress.findResumeIndex('81', steps), null);
  progress.markStep('81', steps[6].id);
  assert.equal(progress.findResumeIndex('81', steps), 6);
  progress.skipTutorial('81');
  assert.equal(progress.findResumeIndex('81', steps), 6);
  progress.markStep('81', 'korak-kojeg-vise-nema');
  assert.equal(progress.findResumeIndex('81', steps), null);
  progress.completeTutorial('81');
  assert.equal(progress.findResumeIndex('81', steps), null);
});

async function open(t, { id, page = '', prepare }) {
  const originalFetch = globalThis.fetch;
  const root = `/simulations/${id}`;
  const states = [{ id: 3, playerId: 1, name: 'Republika Alfa', budget: 1000 }];
  const seats = [{ id: 1, name: 'Ana' }];
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname.slice(4);
    const data = path === root ? { id, mode: 'single_player', players: seats, states, armies: [], name: 'Balkanika', turnNumber: 1 }
      : path.endsWith('/status') ? { players: seats, proposals: [], turnNumber: 1 }
        : path.endsWith('/finances') ? { state: states[0], incomeForecast: { total: 100 }, obligations: { total: 10 } } : { pending: [], turnNumber: 1 };
    return new Response(JSON.stringify({ data }));
  };
  localStorage.setItem(`armiskop.multiplayer.seat.${id}`, '1');
  prepare?.();
  const pages = h(Routes, null,
    h(Route, { path: `${root}/market`, element: h('section', { 'data-tour': 'page-market' }, 'Nabavka') }),
    h(Route, { path: `${root}/armies/:armyId`, element: h('section', null, 'Vojska') }),
    h(Route, { path: root, element: h('section', { 'data-tour': 'hq' }, 'Središte') }));
  const tree = () => h(ConfirmProvider, null, h(MultiplayerProvider, { simulationId: id },
    h(TutorialProvider, { simulationId: id }, h(Shell, { simulationId: id }, pages, h(TutorialHost)))));
  let view = await mount(tree(), { path: root + page });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = originalFetch;
    localStorage.removeItem(`armiskop.multiplayer.seat.${id}`);
    localStorage.removeItem(`armiskop:tutorial:v1:${id}`);
  });
  const reopen = async (path) => {
    await view.unmount();
    view = await mount(tree(), { path: root + path });
    return view;
  };
  return { view, reopen };
}

const offer = () => document.body.querySelector('[aria-label="Želiš li tutorijal?"]');
const card = () => document.body.querySelector('.tutorial-root');

test('ponuda bez odgovora se ne otvara ponovo kad se partija opet otvori', async (t) => {
  const { reopen } = await open(t, { id: 908 });
  assert.ok(offer());
  await reopen('/market');
  assert.equal(offer(), null);
});

test('„?“ stoji uz otvoreno odredište, ne mijenja napredak i vraća fokus', async (t) => {
  const { view, reopen } = await open(t, { id: 909, page: '/market', prepare: () => progress.markStep('909', 'end-turn') });
  const help = view.container.querySelector('.screen-help');
  assertSameNode(help.previousElementSibling ?? help.parentNode.querySelector('[aria-current="page"]'), view.container.querySelector('.ks-destination[aria-current="page"]'));
  help.focus();
  await click(help);
  await wait(200);
  assert.match(card().textContent, /O ovom ekranu.*Nabavka.*Zatvori.*Razumijem/);
  assert.doesNotMatch(card().textContent, /Nazad|Preskoči/);
  await press('Escape');
  assert.equal(card(), null, 'zatvaranje ne traži potvrdu');
  assertSameNode(document.activeElement, help);
  assert.equal(progress.readProgress('909').stepId, 'end-turn');
  const army = await reopen('/armies/5');
  assertSameNode(army.container.querySelector('.screen-help'), null);
});

test('započet obilazak se iz pauze nastavlja od svog koraka ili počinje ispočetka', async (t) => {
  const { view } = await open(t, { id: 910, prepare: () => progress.markStep('910', 'end-turn') });
  assert.equal(card(), null, 'obilazak se ne otvara sam');
  const position = resolveTutorialSteps('play').findIndex(({ id }) => id === 'end-turn') + 1;
  const pause = () => view.container.querySelector('.gs-pause-panel');
  await click(view.container.querySelector('.gs-pause-button'));
  assert.match(pause().textContent, new RegExp(`Nastavlja se od koraka ${position} od`));
  await click(findButton(pause(), 'Tutorijal'));
  await wait(200);
  assert.match(card().textContent, new RegExp(`Tutorijal · ${position} /`));
  await click(findButton(card(), 'Preskoči'));
  await click(findButton(document.body.querySelector('[aria-label="Preskočiti tutorijal?"]'), 'Preskoči'));
  await click(view.container.querySelector('.gs-pause-button'));
  await click(findButton(pause(), 'Tutorijal ispočetka'));
  await wait(200);
  assert.match(card().textContent, /Tutorijal · 1 \//);
});
