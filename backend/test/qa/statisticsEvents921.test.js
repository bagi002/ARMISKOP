import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Statistika: početni izbor suparnika i oznake velikih događaja (REQ-SW-1459, Issue #921).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { rivalIds } = load('utils/statisticsOverviewUi.js');
const { eventsOfStates, groupEventMarks } = load('utils/statisticsEventsUi.js');
const { statisticsEventMarks } = load('utils/screenPreferences.js');
const StatisticsStatesPanel = load('components/StatisticsStatesPanel.jsx').default;
const { readSavedStateIds, writeSavedStateIds } = load('utils/statisticsStatesSelectionUi.js');
const h = React.createElement;

const state = (id, armyPoints, extra = {}) => ({ id, name: `Država ${'ABCDEFGHIJ'[id - 1]}`, color: '#3987e5', confederationId: null, series: [{ turnNumber: 1, armyPoints, budget: id * 10 }, { turnNumber: 2, armyPoints, budget: id * 10 }], ...extra });
const states = [state(1, 40), state(2, 0, { confederationId: 1 }), state(3, 90), state(4, 80), state(5, 70), state(6, 60), state(7, 50), state(8, 30), state(9, 0), state(10, null)];
const turns = [{ turnNumber: 1, month: 1, year: 1950 }, { turnNumber: 2, month: 4, year: 1950 }];
const events = [
  { key: 'a', turnNumber: 1, kind: 'war', title: 'Rat na sjeveru', stateIds: [1, 3] },
  { key: 'b', turnNumber: 2, kind: 'peace', title: 'Rat na sjeveru', stateIds: [1, 3] },
  { key: 'c', turnNumber: 2, kind: 'independence', title: 'Država 9 napušta konfederaciju', stateIds: [9] }
];
const points = (point) => point.armyPoints;

test('početni izbor je moja država i pet najjačih suparnika, bez nule i svoje konfederacije', () => {
  assert.deepEqual(rivalIds(states, points, { ownState: { id: 1 }, ownedIds: [1] }), [1, 3, 4, 5, 6, 7]);
  assert.deepEqual(rivalIds(states, points, { ownState: { id: 2 }, ownedIds: [2] }), [2, 3, 4, 5, 6, 7], 'članica se ne poredi sa svojom konfederacijom');
  assert.deepEqual(rivalIds(states, points, {}), [3, 4, 5, 6, 7, 1], 'bez svoje države ulaze najjače');
});

test('oznake prate države na grafikonu, a bliske se spajaju u jednu sa brojem', () => {
  assert.deepEqual(eventsOfStates(events, [1]).map((event) => event.key), ['a', 'b']);
  const far = groupEventMarks(events, turns, (index) => index * 100);
  assert.deepEqual(far.map((mark) => [mark.text, mark.kind]), [['R', 'war'], ['2', 'mixed']]);
  assert.match(far[1].label, /04\/1950, potez 2, Kraj rata: Rat na sjeveru\. 04\/1950, potez 2, Nezavisnost: Država 9/);
  const [near, ...rest] = groupEventMarks(events, turns, (index) => index * 10);
  assert.deepEqual([near.text, rest.length], ['3', 0]);
  assert.deepEqual(groupEventMarks([{ ...events[0], turnNumber: 9 }], turns, () => 0), [], 'potez van perioda nema oznaku');
});

function Host({ metric }) {
  return h(StatisticsStatesPanel, { simulationId: 921, turns, states, nationalities: [], metric, onMetricChange() {}, desk: true, onCompareChange() {}, events, owner: { ownState: { id: 1 }, ownedIds: [1] } });
}
const shown = (view) => view.container.querySelector('.stats-legend').textContent.match(/Država [A-J]/g).map((name) => name.at(-1)).join('');

test('izbor prati pokazatelj dok igrač ne izabere, a sačuvan izbor ima prednost', async () => {
  let view = await mount(h(Host, { metric: 'armyPoints' }));
  assert.equal(shown(view), 'ACDEFG');
  assert.equal(readSavedStateIds(921), null, 'početni izbor se ne čuva kao igračev');
  await view.unmount();
  view = await mount(h(Host, { metric: 'budget' }));
  assert.equal(shown(view), 'AFGHIJ');
  await view.unmount();
  writeSavedStateIds(921, [8, 9]);
  view = await mount(h(Host, { metric: 'armyPoints' }));
  assert.equal(shown(view), 'HI');
  assert.deepEqual(view.container.querySelectorAll('.stats-event').map((mark) => mark.querySelector('text').textContent), ['N']);
  await view.unmount();
  writeSavedStateIds(921, []);
});

test('fokus na oznaci kaže šta se desilo, a oznake se mogu isključiti', async () => {
  const view = await mount(h(Host, { metric: 'armyPoints' }));
  const marks = () => view.container.querySelectorAll('.stats-event');
  assert.equal(marks().length, 2);
  await React.act(async () => { marks()[0].dispatchEvent(new Event('focusin', { bubbles: true })); });
  assert.match(view.container.querySelector('.stats-event-tooltip').textContent, /01\/1950, potez 1 Početak rata: Rat na sjeveru/);
  const toggle = view.container.querySelector('.stats-events-toggle').querySelector('input');
  toggle.type = 'checkbox';
  toggle.checked = false;
  toggle._valueTracker?.setValue('true');
  await click(toggle);
  assert.equal(marks().length, 0);
  assert.equal(localStorage.getItem('armiskop.statisticsEvents'), 'off');
  statisticsEventMarks.apply('on');
  await view.unmount();
});
