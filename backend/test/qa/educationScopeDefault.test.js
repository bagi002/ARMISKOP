import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  clearEducationFilters, countEngineersBySkill, hasExplicitEducationFilter,
  resolveEducationScope, withEducationFilterParam
} from '../../../frontend/src/utils/educationDirectoryUi.js';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Universities = load('pages/SimulationUniversitiesPage.jsx').default;
const Engineers = load('pages/SimulationEngineersPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const states = [
  { id: 1, name: 'Republika', playerId: 1 },
  { id: 2, name: 'Kraljevina', playerId: 2 },
  { id: 3, name: 'Prazna', playerId: 3 },
  { id: 5, name: 'Federacija', playerId: 1, isConfederation: true },
  { id: 6, name: 'Članica', playerId: null, confederationId: 5 }
];
const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Ivo' }, { id: 3, name: 'Bez imovine' }];
const universities = [
  { id: 101, cityId: 11, cityName: 'Grad A', name: 'Moj univerzitet', stateId: 1, stateName: 'Republika', level: 2, profile: 'general', expectedGraduates: 1, activeGraduates: 2, upkeep: 10, progressPercent: 10 },
  { id: 102, cityId: 12, cityName: 'Grad B', name: 'Tuđi univerzitet', stateId: 2, stateName: 'Kraljevina', level: 3, profile: 'productivity', expectedGraduates: 2, activeGraduates: 4, upkeep: 20, progressPercent: 30 },
  { id: 106, cityId: 16, cityName: 'Grad C', name: 'Univerzitet članice', stateId: 6, stateName: 'Članica', level: 1, profile: 'development', expectedGraduates: 1, activeGraduates: 1, upkeep: 5, progressPercent: 0 }
];
const engineers = [
  { id: 201, fullName: 'Ana Savić', skill: 'productivity', status: 'employed', universityName: 'Moj univerzitet', workStateId: 1, workStateName: 'Republika', homeStateId: 1, homeStateName: 'Republika', cityId: 11, cityName: 'Grad A', factoryId: 1, factoryName: 'Moj pogon', factoryLevel: 1, level: 2, remainingTurns: 20, progressPercent: 25, xpIntoLevel: 5, xpForNextLevel: 20, career: [] },
  { id: 202, fullName: 'Ivo Ivić', skill: 'development', status: 'employed', universityName: 'Tuđi univerzitet', workStateId: 2, workStateName: 'Kraljevina', homeStateId: 2, homeStateName: 'Kraljevina', cityId: 12, cityName: 'Grad B', factoryId: 2, factoryName: 'Tuđi pogon', factoryLevel: 2, level: 3, remainingTurns: 18, progressPercent: 50, xpIntoLevel: 10, xpForNextLevel: 20, career: [] },
  { id: 203, fullName: 'Marko Dijaspora', skill: 'productivity', status: 'employed', universityName: 'Moj univerzitet', workStateId: 2, workStateName: 'Kraljevina', homeStateId: 1, homeStateName: 'Republika', cityId: 12, cityName: 'Grad B', factoryId: 2, factoryName: 'Tuđi pogon', factoryLevel: 2, level: 1, remainingTurns: 30, progressPercent: 0, xpIntoLevel: 0, xpForNextLevel: 10, career: [] },
  { id: 206, fullName: 'Jovana Članica', skill: 'rationalization', status: 'unemployed', universityName: 'Univerzitet članice', workStateId: 6, workStateName: 'Članica', homeStateId: 6, homeStateName: 'Članica', cityId: 16, cityName: 'Grad C', level: 1, remainingTurns: 28, progressPercent: 0, xpIntoLevel: 0, xpForNextLevel: 10, career: [] }
];
const root = '/simulations/9';

async function open(t, path, { mode = 'multiplayer', player = 1 } = {}) {
  const prevFetch = globalThis.fetch;
  const simulation = { id: 9, mode, name: 'Partija', hasMap: true, states, players, armies: [], turnNumber: 4 };
  if (mode === 'gm') localStorage.removeItem('armiskop.multiplayer.seat.9');
  else localStorage.setItem('armiskop.multiplayer.seat.9', String(player));
  globalThis.fetch = async (url) => {
    const address = new URL(url).pathname.slice(4);
    const engineer = engineers.find((entry) => address === `${root}/engineers/${entry.id}`);
    const data = address === root ? simulation
      : address === `${root}/universities` ? { universities, states, turnNumber: 4, summary: {} }
        : address === `${root}/engineers` ? { engineers, states, skills: [], perks: [], turnNumber: 4, summary: { bySkill: { productivity: 2, development: 1, rationalization: 1 } }, flows: {} }
          : engineer ? { engineer }
            : address.endsWith('/status') ? { players, proposals: [] } : {};
    return new Response(JSON.stringify({ data }));
  };
  const routes = h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/universities', element: h(Universities) }),
    h(Route, { path: '/simulations/:simulationId/engineers', element: h(Engineers) })
  );
  const view = await mount(h(MultiplayerProvider, { simulationId: 9 }, routes), { path });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.9');
    globalThis.fetch = prevFetch;
  });
  return view;
}

test('resolveEducationScope poštuje GM, eksplicitni scope i filtere u URL-u', () => {
  const seat = { usesSeats: true, canUseGmTools: false };
  const gm = { usesSeats: false, canUseGmTools: true };
  assert.equal(resolveEducationScope(new URLSearchParams(''), 'universities', seat), 'mine');
  assert.equal(resolveEducationScope(new URLSearchParams('sort=name&view=cards'), 'universities', seat), 'mine');
  assert.equal(resolveEducationScope(new URLSearchParams('scope=all'), 'universities', seat), 'all');
  assert.equal(resolveEducationScope(new URLSearchParams('scope=mine'), 'universities', seat), 'mine');
  assert.equal(resolveEducationScope(new URLSearchParams('stateId=2'), 'universities', seat), 'all');
  assert.equal(resolveEducationScope(new URLSearchParams('state=2'), 'engineers', seat), 'all');
  assert.equal(resolveEducationScope(new URLSearchParams('q=Ana'), 'engineers', seat), 'all');
  assert.equal(resolveEducationScope(new URLSearchParams('engineer=202'), 'engineers', seat), 'all');
  assert.equal(resolveEducationScope(new URLSearchParams('entry=102'), 'universities', seat), 'all');
  assert.equal(resolveEducationScope(new URLSearchParams(''), 'universities', gm), 'all');
  assert.equal(resolveEducationScope(new URLSearchParams('scope=mine'), 'engineers', gm), 'all');
  assert.equal(hasExplicitEducationFilter(new URLSearchParams('sort=level'), 'universities'), false);
  assert.equal(hasExplicitEducationFilter(new URLSearchParams('stateId=2'), 'universities'), true);
});

test('withEducationFilterParam čuva podrazumijevani opseg Moji i pri unosu filtera i izboru stavke', () => {
  const filtered = withEducationFilterParam(new URLSearchParams(''), 'universities', 'q', 'Moj', true);
  assert.equal(filtered.toString(), 'q=Moj&scope=mine');
  assert.equal(clearEducationFilters(filtered, 'universities').toString(), 'scope=mine');
  const selected = withEducationFilterParam(new URLSearchParams(''), 'engineers', 'engineer', '201', true);
  assert.equal(selected.toString(), 'engineer=201&scope=mine');
  const viewed = withEducationFilterParam(new URLSearchParams(''), 'universities', 'view', 'cards', true);
  assert.equal(viewed.toString(), 'view=cards');
  assert.deepEqual(countEngineersBySkill(engineers), { productivity: 2, development: 1, rationalization: 1 });
});

test('Univerziteti: bez filtera igrač kreće od Moji (sa članicom), a prekidač prikazuje sve', async (t) => {
  const view = await open(t, `${root}/universities`);
  const { container } = view;
  assert.ok(container.querySelector('[data-world-entry="101"]'));
  assert.ok(container.querySelector('[data-world-entry="106"]'));
  assertSameNode(container.querySelector('[data-world-entry="102"]'), null);
  assert.equal(findButton(container, 'Moji').getAttribute('aria-pressed'), 'true');
  assert.equal(findButton(container, 'Svi').getAttribute('aria-pressed'), 'false');
  await click(findButton(container, 'Svi'));
  assert.equal(new URLSearchParams(view.location.search).get('scope'), 'all');
  assert.ok(container.querySelector('[data-world-entry="102"]'));
});

test('Inženjeri: bez filtera igrač kreće od Moji (rad, državljanstvo, članica), a scope=all prikazuje sve', async (t) => {
  const ownView = await open(t, `${root}/engineers`);
  assert.ok(ownView.container.querySelector('[data-world-entry="201"]'));
  assert.ok(ownView.container.querySelector('[data-world-entry="203"]'));
  assert.ok(ownView.container.querySelector('[data-world-entry="206"]'));
  assertSameNode(ownView.container.querySelector('[data-world-entry="202"]'), null);
  assert.equal(findButton(ownView.container, 'Moji').getAttribute('aria-pressed'), 'true');
  await click(ownView.container.querySelector('[data-world-entry="201"]'));
  assert.equal(new URLSearchParams(ownView.location.search).get('scope'), 'mine');
  assertSameNode(ownView.container.querySelector('[data-world-entry="202"]'), null);
  await click(findButton(ownView.container, 'Svi'));
  assert.ok(ownView.container.querySelector('[data-world-entry="202"]'));
});

test('Igrač bez univerziteta i bez inženjera vidi jasnu poruku i dugme Prikaži sve', async (t) => {
  await t.test('univerziteti', async (t) => {
    const view = await open(t, `${root}/universities`, { player: 3 });
    assert.match(view.container.textContent, /Nemaš nijedan univerzitet/);
    await click(findButton(view.container, 'Prikaži sve'));
    assert.equal(new URLSearchParams(view.location.search).get('scope'), 'all');
    assert.ok(view.container.querySelector('[data-world-entry="102"]'));
  });
  await t.test('inženjeri', async (t) => {
    const view = await open(t, `${root}/engineers`, { player: 3 });
    assert.match(view.container.textContent, /Nemaš nijednog inženjera/);
    await click(findButton(view.container, 'Prikaži sve'));
    assert.equal(new URLSearchParams(view.location.search).get('scope'), 'all');
    assert.ok(view.container.querySelector('[data-world-entry="202"]'));
  });
});

test('GM kreće od svih univerziteta i inženjera bez ScopeSwitch prekidača', async (t) => {
  await t.test('univerziteti', async (t) => {
    const { container } = await open(t, `${root}/universities`, { mode: 'gm' });
    assert.ok(container.querySelector('[data-world-entry="101"]'));
    assert.ok(container.querySelector('[data-world-entry="102"]'));
    assertSameNode(findButton(container, 'Moji'), null);
  });
  await t.test('inženjeri', async (t) => {
    const { container } = await open(t, `${root}/engineers`, { mode: 'gm' });
    assert.ok(container.querySelector('[data-world-entry="201"]'));
    assert.ok(container.querySelector('[data-world-entry="202"]'));
    assertSameNode(findButton(container, 'Moji'), null);
  });
});
