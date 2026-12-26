import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1192 (Issue #565): pomjeranje iz koda poštuje sistemsko smanjeno kretanje; stari izbor igre se ne čita.
const SOURCE = fileURLToPath(new URL('../../../frontend/src/', import.meta.url));
const { restoreRegistryRow } = loadFrontendModule(join(SOURCE, 'utils/restoreRegistryRow.js'));
const { scrollToElement } = loadFrontendModule(join(SOURCE, 'utils/scrollToElement.js'));
const StateCitiesDirectory = loadFrontendModule(join(SOURCE, 'components/state/StateCitiesDirectory.jsx')).default;

function setMotion(t, { system = false } = {}) {
  const originalMatchMedia = globalThis.matchMedia;
  globalThis.matchMedia = (query) => ({ matches: system && query === '(prefers-reduced-motion: reduce)' });
  t.after(() => { globalThis.matchMedia = originalMatchMedia; });
}

const CASES = [
  ['bez smanjenog kretanja', {}, 'smooth'],
  ['sistemski izbor', { system: true }, 'instant']
];

for (const [name, motion, behavior] of CASES) {
  test(`scrollToElement, ${name}: ${behavior}, isti položaj`, (t) => {
    setMotion(t, motion);
    const calls = [];
    scrollToElement({ scrollIntoView: (options) => calls.push(options) }, { block: 'nearest', inline: 'nearest' });
    assert.deepEqual(calls, [{ block: 'nearest', inline: 'nearest', behavior }]);
    scrollToElement(null);
  });

  test(`istaknuti grad, ${name}: ${behavior}`, async (t) => {
    setMotion(t, motion);
    const calls = [];
    const prototype = Object.getPrototypeOf(document.createElement('div'));
    const original = prototype.scrollIntoView;
    prototype.scrollIntoView = (options) => calls.push(options);
    const city = { id: 5, stateId: 1, name: 'Niš', stateName: 'Srbija', population: 1000, unemploymentPercent: 0, infrastructure: 50, factoryCount: 0 };
    const view = await mount(
      React.createElement(StateCitiesDirectory, { simulationId: '4', cities: [city], state: { id: 1 }, showState: false }),
      { path: '/simulations/4/states/1?tab=cities&view=cards&city=5' }
    );
    t.after(async () => {
      prototype.scrollIntoView = original;
      await view.unmount();
    });
    assert.deepEqual(calls, [{ block: 'nearest', behavior }]);
  });
}

test('obnova reda poštuje smanjeno kretanje i postojeći fokus', async (t) => {
  setMotion(t, { system: true });
  const view = await mount(React.createElement('section', null,
    React.createElement('input', { type: 'search' }),
    React.createElement('button', null, 'Zapis')
  ));
  t.after(async () => view.unmount());
  const search = view.container.querySelector('input');
  const row = view.container.querySelector('button');
  const calls = [];
  row.scrollIntoView = (options) => calls.push(options);

  search.focus();
  restoreRegistryRow(row);
  assertSameNode(document.activeElement, search, 'fokus pretrage');
  search.blur();
  restoreRegistryRow(row);
  assertSameNode(document.activeElement, row, 'fokus obnovljenog reda');
  assert.deepEqual(calls, [
    { block: 'nearest', inline: 'nearest', behavior: 'instant' },
    { block: 'nearest', inline: 'nearest', behavior: 'instant' }
  ]);
});

test('nijedno mjesto u igri ne pomjera ekran mimo scrollToElement', () => {
  const offenders = readdirSync(SOURCE, { recursive: true })
    .filter((file) => /\.jsx?$/.test(file) && !file.endsWith('scrollToElement.js'))
    .filter((file) => /\.scrollIntoView\b|behavior:\s*['"]smooth/.test(readFileSync(join(SOURCE, file), 'utf8')));
  assert.deepEqual(offenders, []);
});
