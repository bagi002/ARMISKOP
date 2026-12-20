import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount, requireFrontend } from './frontendDomHarness.js';
import { resolveShortcutItem } from '../../frontend/src/utils/gameShellUi.js';
import { resolveNavProfile, simulationPath } from '../../frontend/src/utils/simulationNavigation.js';
import {
  PLAY_OLD_ITEM_MAP, PLAY_SHORTCUT_MAP, buildPlayDestinations, resolvePlayDeskEntry,
  resolvePlayDeskNote, resolvePlayDestinationKey, resolvePlayEntryHref
} from '../../frontend/src/utils/playDeskNav.js';

// REQ-SW-1292: pet ulaza SP/MP, mapa starih stavki, glavni tok odredišta i povratak.
const src = (path) => fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url));
const DeskNav = loadFrontendModule(src('components/shell/DeskNav.jsx')).default;
const DeskDestinations = loadFrontendModule(src('components/shell/DeskDestinations.jsx')).default;
const { useLocation } = requireFrontend('react-router-dom');
const OWNS = (id) => Number(id) === 7;
const h = React.createElement;

function findLink(container, label) {
  const links = [];
  const walk = (node) => {
    if (node.tagName === 'A' && node.textContent.trim() === label) links.push(node);
    (node.childNodes ?? []).forEach(walk);
  };
  walk(container);
  return links[0] ?? null;
}

function PlayDeskFrame() {
  const location = useLocation();
  const entry = resolvePlayDeskEntry(location.pathname, location.search, { ownsState: OWNS });
  const destinations = buildPlayDestinations(4, 7)[entry] ?? [];
  return h(React.Fragment, null,
    h(DeskNav, { simulationId: 4, navProfile: 'play', ownedStates: [{ id: 7 }], activeStateId: 7, activeEntry: entry }),
    h(DeskDestinations, {
      entryLabel: entry === 'military' ? 'Vojska' : entry === 'state' ? 'Država' : 'Svijet',
      destinations,
      activeKey: resolvePlayDestinationKey(location.pathname, location.search, { ownsState: OWNS }),
      note: resolvePlayDeskNote(entry, 7)
    }),
    h('p', { 'data-path': `${location.pathname}${location.search}` }, `${location.pathname}${location.search}`)
  );
}

test('mapa starih stavki vodi na novo odredište, a prečice 1–9 i M ostaju', () => {
  for (const [key, mapped] of Object.entries(PLAY_OLD_ITEM_MAP)) {
    assert.ok(mapped.entry, key);
    if (mapped.href !== 'ownedState') {
      const path = `/simulations/4${mapped.href}`;
      const [pathname, search = ''] = path.split('?');
      assert.equal(resolvePlayDeskEntry(pathname, search ? `?${search}` : '', { ownsState: OWNS }), mapped.entry, key);
    }
  }
  assert.equal(resolvePlayEntryHref(4, 'state', 7), '/simulations/4/states/7');
  assert.equal(resolvePlayDeskEntry('/simulations/4/states/7', '?tab=relations', { ownsState: OWNS }), 'state');
  assert.equal(resolvePlayDestinationKey('/simulations/4/states/7', '?tab=relations', { ownsState: OWNS }), 'relations');
  assert.equal(resolvePlayDeskEntry('/simulations/4/states/7', '?tab=armies', { ownsState: OWNS }), 'military');
  assert.equal(resolvePlayDeskEntry('/simulations/4/states/9', '', { ownsState: OWNS }), 'world');
  assert.deepEqual(Object.keys(PLAY_SHORTCUT_MAP), ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'M']);
  assert.equal(resolveShortcutItem('1').key, 'home');
  assert.equal(resolveShortcutItem('M').key, 'map');
  assert.equal(simulationPath(4, PLAY_SHORTCUT_MAP['3']), '/simulations/4/states');
  assert.equal(resolveNavProfile('single_player'), 'play');
  assert.equal(resolveNavProfile('multiplayer'), 'play');
  assert.equal(resolveNavProfile('gm'), 'full');
  assert.equal(resolveNavProfile('gm_multiplayer'), 'full');
});

test('posmatrač bez države ne dobija lažnu svoju državu', () => {
  assert.deepEqual(buildPlayDestinations(4, null).state, []);
  assert.equal(resolvePlayDeskNote('state', null), 'Nemaš državu. Pregled svijeta je u Svijetu.');
  assert.equal(resolvePlayEntryHref(4, 'state', null), '/simulations/4/states');
  assert.equal(buildPlayDestinations(4, 7).military.some((item) => item.key === 'defense'), true);
  assert.equal(buildPlayDestinations(4, null).military.some((item) => item.key === 'defense'), false);
});

test('glavni tok: Vojska, Nabavka, rezultat i povratak u Središte', async () => {
  const view = await mount(h(PlayDeskFrame), { path: '/simulations/4' });
  try {
    assert.equal(findLink(view.container, 'Središte')?.getAttribute('aria-current'), 'page');
    await click(findLink(view.container, 'Vojska'));
    assert.equal(view.location.pathname + view.location.search, '/simulations/4/armies?mine=1');
    assert.ok(findLink(view.container, 'Nabavka'));
    assert.equal(findLink(view.container, 'Moje vojske')?.getAttribute('aria-current'), 'page');
    await click(findLink(view.container, 'Nabavka'));
    assert.equal(view.location.pathname, '/simulations/4/market');
    assert.equal(findLink(view.container, 'Nabavka')?.getAttribute('aria-current'), 'page');
    assert.equal(findLink(view.container, 'Vojska')?.getAttribute('aria-current'), 'page');
    await click(findLink(view.container, 'Središte'));
    assert.equal(view.location.pathname, '/simulations/4');
    assert.equal(findLink(view.container, 'Nabavka'), null);
  } finally {
    await view.unmount();
  }
});

test('Država otvara Odnose, a povratak čuva isti okvir', async () => {
  const view = await mount(h(PlayDeskFrame), { path: '/simulations/4/states/7' });
  try {
    assert.equal(findLink(view.container, 'Pregled')?.getAttribute('aria-current'), 'page');
    await click(findLink(view.container, 'Odnosi'));
    assert.equal(view.location.pathname + view.location.search, '/simulations/4/states/7?tab=relations');
    assert.equal(findLink(view.container, 'Odnosi')?.getAttribute('aria-current'), 'page');
    await click(findLink(view.container, 'Središte'));
    assert.equal(view.location.pathname, '/simulations/4');
    assert.ok(findLink(view.container, 'Država'));
  } finally {
    await view.unmount();
  }
});

test('opseg ratova ostaje u adresi, a SP/MP okvir nema lijevi meni', () => {
  const wars = readFileSync(src('hooks/useSimulationWars.js'), 'utf8');
  const shell = readFileSync(src('components/shell/GameShell.jsx'), 'utf8');
  assert.match(wars, /searchParams\.get\('mine'\) === '1'/);
  assert.match(shell, /navProfile === 'play' \|\| publishedDesk/);
  assert.match(shell, /desk \? null : <CommandRail/);
});
