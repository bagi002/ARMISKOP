import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';
import { buildScenarioItems, groupScenariosByStatus } from '../../../frontend/src/utils/libraryUi.js';

// REQ-SW-1403 (#936): spremni scenariji prvi, moje mape koje traže dopunu druge, „Uskoro“ sklopljeno na dnu.

const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { default: MapsScreen } = loadFrontendModule(src('components/home/MapsScreen.jsx'));
const { default: WizardMapStep } = loadFrontendModule(src('components/newgame/WizardMapStep.jsx'));

const CATALOG = [
  { id: 'moja-blocked', name: 'Nedovršena mapa', source: 'custom', stateCount: 2, totalKm2: 1000, updatedAt: '2026-12-20 10:00:00', startProblem: 'Država nema grad.' },
  { id: 'balkan-1997', name: 'Balkan 1997', source: 'builtin', stateCount: 6, totalKm2: 200000, comingSoon: true },
  { id: 'balkan-1950', name: 'Balkan 1950', source: 'builtin', stateCount: 8, totalKm2: 300000 },
  { id: 'balkan-2005', name: 'Balkan 2005', source: 'builtin', stateCount: 7, totalKm2: 250000, comingSoon: true },
  { id: 'moja-ready', name: 'Moja spremna', source: 'custom', stateCount: 3, totalKm2: 50000, updatedAt: '2026-12-19 10:00:00' }
];

const rowNames = (container) => container.querySelectorAll('.mm-library-name').map((el) => el.textContent);
const selectedName = (container) => container.querySelector('.mm-library-item.is-selected')?.querySelector('.mm-library-name')?.textContent ?? null;

test('groupScenariosByStatus i buildScenarioItems slažu spremne, blokirane pa Uskoro', () => {
  const groups = groupScenariosByStatus(CATALOG);
  assert.deepEqual(groups.ready.map((m) => m.id), ['balkan-1950', 'moja-ready']);
  assert.deepEqual(groups.blocked.map((m) => m.id), ['moja-blocked']);
  assert.deepEqual(groups.soon.map((m) => m.id), ['balkan-1997', 'balkan-2005']);
  assert.deepEqual(buildScenarioItems(groups, false).map((m) => m.id), ['balkan-1950', 'moja-ready', 'moja-blocked']);
  assert.deepEqual(buildScenarioItems(groups, true).map((m) => m.id), ['balkan-1950', 'moja-ready', 'moja-blocked', 'balkan-1997', 'balkan-2005']);
});

test('MapsScreen i WizardMapStep prikazuju isti redoslijed i sklopljeno Uskoro', async (t) => {
  for (const [label, render] of [
    ['MapsScreen', () => React.createElement(MapsScreen, { onBack() {} })],
    ['WizardMapStep', () => React.createElement(WizardMapStep, { selectedId: null, onChoose() {}, onBack() {} })]
  ]) {
    const answer = holdFetch();
    const view = await mount(render());
    t.after(() => view.unmount());
    await answer('GET', '/maps', { data: CATALOG });

    assert.deepEqual(rowNames(view.container), ['Moja spremna', 'Balkan 1950', 'Nedovršena mapa'], label);
    assert.equal(selectedName(view.container), 'Moja spremna', label);

    const toggle = findButton(view.container, 'Uskoro (2)');
    assert.ok(toggle, label);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false', label);
    await click(toggle);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true', label);
    assert.deepEqual(rowNames(view.container), ['Moja spremna', 'Balkan 1950', 'Nedovršena mapa', 'Balkan 1997', 'Balkan 2005'], label);
  }
});

test('MapsScreen: dupliranje i brisanje blokirane mape pogađaju pravu mapu', async (t) => {
  const answer = holdFetch();
  const view = await mount(React.createElement(MapsScreen, { onBack() {} }));
  t.after(() => view.unmount());
  await answer('GET', '/maps', { data: CATALOG });

  await press('ArrowDown');
  await press('ArrowDown');
  assert.equal(selectedName(view.container), 'Nedovršena mapa');

  await click(findButton(view.container, 'Dupliraj'));
  const copy = { ...CATALOG[0], id: 'moja-kopija', name: 'Nedovršena mapa (kopija)', updatedAt: '2026-12-21 10:00:00' };
  await answer('POST', '/maps/moja-blocked/duplicate', { data: copy });
  await answer('GET', '/maps', { data: [copy, ...CATALOG] });
  assert.equal(selectedName(view.container), 'Nedovršena mapa (kopija)');

  await click(findButton(view.container, 'Obriši mapu'));
  await click(findButton(document.body.querySelector('[role="dialog"]'), 'Obriši mapu'));
  await answer('DELETE', '/maps/moja-kopija', { data: {} });
  await answer('GET', '/maps', { data: CATALOG });
  assert.ok(!rowNames(view.container).includes('Nedovršena mapa (kopija)'));
});

test('kad nijedan scenarij nije spreman, prikazuje se poruka šta igrač može da uradi', async (t) => {
  const onlyUnavailable = CATALOG.filter((m) => m.startProblem || m.comingSoon);
  for (const [label, render] of [
    ['MapsScreen', () => React.createElement(MapsScreen, { onBack() {} })],
    ['WizardMapStep', () => React.createElement(WizardMapStep, { selectedId: null, onChoose() {}, onBack() {} })]
  ]) {
    const answer = holdFetch();
    const view = await mount(render());
    t.after(() => view.unmount());
    await answer('GET', '/maps', { data: onlyUnavailable });
    const notice = view.container.querySelector('.mm-scenario-notice');
    assert.ok(notice, label);
    assert.match(notice.textContent, /Nijedan scenarij još nije spreman za igru/, label);
    assert.ok(findButton(view.container, 'Uskoro (2)'), label);
  }
});
