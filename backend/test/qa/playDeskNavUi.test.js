import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';
import { buildNavGroups, resolveNavHref, resolveNavProfile } from '../../../frontend/src/utils/simulationNavigation.js';
import {
  buildPlayDestinations, resolvePlayDeskLocation, resolvePlayEntryHref
} from '../../../frontend/src/utils/playDeskNav.js';
import { resolveArmyCrumb } from '../../../frontend/src/utils/armyScreenUi.js';
import { buildWarCrumbs, carryMapReturn } from '../../../frontend/src/utils/warScreenUi.js';
import { resolveTutorialSteps } from '../../../frontend/src/tutorial/tutorialSteps.js';

const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const GameShell = loadFrontendModule(src('components/shell/GameShell.jsx')).default;
const { MultiplayerProvider } = loadFrontendModule(src('context/MultiplayerContext.jsx'));
const { useUiStyle } = loadFrontendModule(src('context/UiStyleContext.jsx'));
const OWNER = { activeStateId: 7, ownsState: (id) => Number(id) === 7 };
const h = React.createElement;

function findLink(container, label) {
  return container.querySelectorAll('a').find((link) => link.textContent.trim() === label) ?? null;
}

function StyleProbe() {
  return h('p', { 'data-content-style': useUiStyle() ?? 'postojeci' });
}

async function mountShell(t, { mode, states = [], armies = [], pathname = '/simulations/4' }) {
  const fetchBefore = globalThis.fetch;
  const answer = holdFetch();
  const seatKey = 'armiskop.multiplayer.seat.4';
  globalThis.localStorage.setItem(seatKey, '2');
  const view = await mount(h(MultiplayerProvider, { simulationId: 4 },
    h(GameShell, { simulationId: 4 }, h(StyleProbe))), { path: pathname });
  t.after(async () => {
    try {
      await view.unmount();
    } finally {
      globalThis.fetch = fetchBefore;
      globalThis.localStorage.removeItem(seatKey);
    }
  });
  await answer('GET', '/simulations/4', {
    data: { id: 4, name: 'Duga partija', mode, turnNumber: 7, players: [{ id: 2, name: 'Igrač' }], states, armies }
  });
  return view;
}

test('stare stavke i kontekst podstranica imaju stvarna odredišta', () => {
  const ownedStates = [{ id: 7 }];
  const destinations = buildPlayDestinations(4, 7);
  const legacy = buildNavGroups('play').flatMap((group) => group.items);
  assert.ok(legacy.some((item) => item.key === 'my-cities'));
  for (const item of legacy) {
    const url = new URL(resolveNavHref(4, item, { ownedStates }), 'http://local');
    const { entry, destinationKey } = resolvePlayDeskLocation(url.pathname, url.search, OWNER);
    assert.ok(destinationKey
      ? destinations[entry].some(({ key }) => key === destinationKey)
      : ['home', 'map'].includes(entry), item.key);
  }
  assert.deepEqual(resolvePlayDeskLocation('/simulations/4/states/7', '?tab=armies', OWNER),
    { entry: 'military', destinationKey: 'defense' });
  assert.deepEqual(resolvePlayDeskLocation('/simulations/4/states/7', '?tab=education', OWNER),
    { entry: 'state', destinationKey: 'people' });
  assert.deepEqual(resolvePlayDeskLocation('/simulations/4/cities/12', '?from=%2Fsimulations%2F4%2Fstates%2F7%3Ftab%3Dpeople', OWNER),
    { entry: 'state', destinationKey: 'people' });
  assert.deepEqual(resolvePlayDeskLocation('/simulations/4/states/9', '', OWNER),
    { entry: 'world', destinationKey: 'states' });
  const url = '/simulations/4/cities?mine=1&q=Most';
  const origin = new URLSearchParams({ from: url });
  assert.equal(resolvePlayDeskLocation('/simulations/4/cities/12', origin, OWNER).entry, 'state');
  origin.set('from', url + '&desk=world');
  assert.equal(resolvePlayDeskLocation('/simulations/4/cities/12', origin, OWNER).entry, 'world');
  assert.equal(resolveNavProfile('gm_multiplayer'), 'full');
});

test('SP u pravom okviru otvara Nabavku, Odnose i povratak bez promjene stila postojećeg sadržaja', async (t) => {
  const view = await mountShell(t, { mode: 'single_player', states: [{ id: 7, name: 'Izabrana država', playerId: 2 }] });
  const link = (label) => findLink(view.container, label);
  assert.equal(link('Središte').getAttribute('aria-current'), 'location');
  assert.equal(view.container.querySelector('.ks-hud').getAttribute('data-ui-style'), 'komanda');
  assert.equal(view.container.querySelector('[data-content-style]').getAttribute('data-content-style'), 'postojeci');
  assertSameNode(view.container.querySelector('[id="gs-rail"]'), null, 'lijevi meni');
  await click(link('Vojska'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/armies?mine=1');
  assert.equal(link('Vojske').getAttribute('aria-current'), 'page');
  await click(link('Nabavka'));
  assert.equal(view.location.pathname, '/simulations/4/market');
  assert.equal(link('Nabavka').getAttribute('aria-current'), 'page');
  assert.equal(link('Vojska').getAttribute('aria-current'), 'location');
  await click(link('Država'));
  await click(link('Narod'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/states/7?tab=people');
  assert.equal(link('Narod').getAttribute('aria-current'), 'page');
  await click(link('Odnosi'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/states/7?tab=relations');
  await click(link('Središte'));
  assert.equal(view.location.pathname, '/simulations/4');
  assert.equal(link('Nabavka'), null);

  const shortcuts = ['','/map','/states','/armies','/wars','/diplomacy','/un','/chronicle','/statistics'];
  for (const [index, suffix] of shortcuts.entries()) {
    await press(String(index + 1));
    assert.equal(view.location.pathname + view.location.search, '/simulations/4' + suffix);
  }
  await press('m');
  assert.equal(view.location.pathname, '/simulations/4/map');
});

test('mrežni igrač mijenja izabranu državu i zadržava povratak u registar kad otvori drugu sekciju', async (t) => {
  const returnTo = '/simulations/4/states?q=Prva';
  const view = await mountShell(t, {
    mode: 'multiplayer',
    states: [{ id: 7, name: 'Prva država', playerId: 2 }, { id: 8, name: 'Druga država', playerId: 2 }],
    pathname: '/simulations/4/states/7?' + new URLSearchParams({ from: returnTo })
  });
  await click(findLink(view.container, 'Ekonomija'));
  assert.equal(new URLSearchParams(view.location.search).get('from'), returnTo);
  await click(view.container.querySelector('.gs-hud-state').querySelector('button'));
  await click(view.container.querySelector('.gs-hud-state').querySelector('[href="/simulations/4/states/8?tab=economy"]'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/states/8?tab=economy');
  await click(findLink(view.container, 'Teritorija'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/states/8?tab=cities');
});

test('posmatrač dobija objašnjenje u Državi i otvoren registar vojski', async (t) => {
  const view = await mountShell(t, { mode: 'multiplayer' });
  const state = findLink(view.container, 'Država');
  await click(state);
  assert.equal(view.location.pathname + view.location.search, resolvePlayEntryHref(4, 'state'));
  assert.equal(state.getAttribute('aria-current'), 'location');
  assert.match(view.container.querySelector('.ks-destinations').textContent, /Nemaš državu/);
  await click(findLink(view.container, 'Vojska'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/armies');
  assert.equal(findLink(view.container, 'Odbrana'), null);
  assert.ok(!resolveTutorialSteps('play', { hasState: false }).some(({ id }) => id === 'nav-my-cities'));
});

test('sačuvani GM otvara fabrike iz punog profila', async (t) => {
  const view = await mountShell(t, { mode: 'gm' });
  const rail = view.container.querySelector('[id="gs-rail"]');
  assert.ok(rail);
  await click(findLink(rail, 'Fabrike'));
  assert.equal(view.location.pathname, '/simulations/4/factories');
});

test('povratak iz vojske, rata i bitke zadržava opseg i tab registra', () => {
  const oldArmies = '/simulations/4/armies';
  const wars = '/simulations/4/wars?tab=peace&mine=1';
  assert.deepEqual(resolveArmyCrumb(4, { usesSeats: true, searchParams: new URLSearchParams({ from: oldArmies }) }),
    { label: 'Vojske', to: oldArmies });
  assert.deepEqual(resolveArmyCrumb(4, { usesSeats: true, explicitList: true }),
    { label: 'Moje vojske', to: '/simulations/4/armies?mine=1&list=1' });
  const searchParams = new URLSearchParams({ from: wars });
  const war = { id: 21, name: 'Rat' };
  const crumbs = buildWarCrumbs(4, war, { name: 'Bitka' }, searchParams);
  assert.equal(crumbs[0].to, wars);
  assert.equal(crumbs[1].to, carryMapReturn('/simulations/4/wars/21', searchParams));
});

test('sa jednom vlastitom vojskom ulaz Vojska vodi u dosije, a Vojske otvara registar bez vraćanja', async (t) => {
  const view = await mountShell(t, {
    mode: 'single_player',
    states: [{ id: 7, name: 'Izabrana država', playerId: 2 }, { id: 8, name: 'Tuđa država', playerId: 3 }],
    armies: [{ id: 10, name: 'Moja vojska', stateId: 7 }, { id: 11, name: 'Tuđa vojska', stateId: 8 }]
  });
  const link = (label) => findLink(view.container, label);
  await click(link('Vojska'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/armies/10');
  assert.equal(link('Vojska').getAttribute('aria-current'), 'location');
  await click(link('Vojske'));
  assert.equal(view.location.pathname + view.location.search, '/simulations/4/armies?mine=1&list=1');
  assert.equal(link('Vojske').getAttribute('aria-current'), 'page');
});
