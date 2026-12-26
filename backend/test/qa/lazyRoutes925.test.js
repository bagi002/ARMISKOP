import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { isChunkLoadError } from '../../../frontend/src/utils/chunkLoadError.js';

// REQ-SW-1404 (#925): ekrani se učitavaju po potrebi kroz React.lazy, a greška dijela koda nudi ponovno učitavanje.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { AppCrashBoundary, GameContentBoundary } = loadFrontendModule(src('components/shell/RenderRecovery.jsx'));
const { default: RouteLoadingFallback } = loadFrontendModule(src('components/shell/RouteLoadingFallback.jsx'));
const h = React.createElement;

function quietErrors(t) {
  const original = console.error;
  console.error = () => {};
  t.after(() => { console.error = original; });
}

test('isChunkLoadError prepoznaje tipične greške dinamičkog uvoza i ignoriše obične greške', () => {
  assert.equal(isChunkLoadError(Object.assign(new Error('failed'), { name: 'ChunkLoadError' })), true);
  assert.equal(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/Map.js')), true);
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true);
  assert.equal(isChunkLoadError(new Error('Loading chunk 12 failed.')), true);
  assert.equal(isChunkLoadError(new Error('Obična greška prikaza')), false);
  assert.equal(isChunkLoadError(null), false);
});

test('GameContentBoundary i AppCrashBoundary nude poruku i dugme Učitaj ponovo kod greške dijela koda', async (t) => {
  quietErrors(t);
  const BrokenChunk = () => { throw new TypeError('Failed to fetch dynamically imported module: /assets/SimulationUnPage.js'); };
  for (const [label, wrap] of [
    ['GameContentBoundary', () => h(GameContentBoundary, { simulationId: '5' }, h(BrokenChunk))],
    ['AppCrashBoundary', () => h(AppCrashBoundary, null, h(BrokenChunk))]
  ]) {
    const view = await mount(wrap());
    t.after(() => view.unmount());
    assert.match(view.container.textContent, /nije učitan/, label);
    assert.match(view.container.textContent, /nove verzije igre/, label);
    assert.ok(findButton(view.container, 'Učitaj ponovo'), label);
  }
});

test('RouteLoadingFallback koristi postojeće stanje učitavanja', async (t) => {
  const view = await mount(h(RouteLoadingFallback));
  t.after(() => view.unmount());
  assert.ok(view.container.querySelector('[role="status"]'));
  assert.match(view.container.textContent, /Učitavanje ekrana/);
});

test('App.jsx uvozi ekrane iz lazyRoutes, a SimulationMultiplayerGate pokreće prefetch poslije ulaska', () => {
  const app = readFileSync(src('App.jsx'), 'utf8');
  const lazy = readFileSync(src('utils/lazyRoutes.js'), 'utf8');
  const gate = readFileSync(src('components/multiplayer/SimulationMultiplayerGate.jsx'), 'utf8');
  const vite = readFileSync(fileURLToPath(new URL('../../../frontend/vite.config.js', import.meta.url)), 'utf8');

  assert.match(app, /from '\.\/utils\/lazyRoutes'/);
  assert.match(app, /<Suspense fallback={<RouteLoadingFallback \/>}>/);
  assert.match(lazy, /lazy\(loadSimulationMapPage\)/);
  assert.match(lazy, /loadSimulationMapPage\(\)/);
  assert.match(lazy, /loadSimulationStatePage\(\)/);
  assert.match(lazy, /loadSimulationArmiesPage\(\)/);
  assert.match(gate, /if \(phase === 'game'\) prefetchGamePages\(\)/);
  assert.match(vite, /'vendor-react'/);
});
