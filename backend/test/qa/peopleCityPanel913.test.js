import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1457 (Issue #913): red bira grad, a podaci i gradnja univerziteta su u panelu izabranog grada.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const StatePeopleTab = load('components/state/StatePeopleTab.jsx').default;
const { describeCityUniversity } = load('utils/peopleCityUi.js');

const city = (id, name, extra = {}) => ({
  id, stateId: 1, name, population: 1000 * id, unemploymentPercent: 40 - id, lastChange: -5, universityCount: 0, universityLevelTotal: 0, isOccupied: false, ...extra
});
const record = {
  state: { id: 1, name: 'Alfa', population: 6000, employed: 10, unemployed: 10, budget: 0, budgetPots: { education: 200000 } },
  factories: [], cities: [city(1, 'Niš'), city(2, 'Čačak', { universityCount: 2, universityLevelTotal: 5 }), city(3, 'Pirot', { isOccupied: true })]
};
const open = (path = '/simulations/1/states/1?tab=people') => mount(React.createElement(StatePeopleTab, { simulationId: 1, record, desk: true }), { path });
const rows = (view) => view.container.querySelector('tbody').querySelectorAll('tr');
const names = (view) => rows(view).map((row) => row.querySelector('td').textContent.replace(/Okupiran|Glavni/, ''));
const panel = (view) => view.container.querySelector('.ks-people-city');
const chosen = (view) => rows(view).filter((row) => row.getAttribute('aria-current') === 'true').map((row) => row.querySelector('a, span').textContent);

test('klik i Enter na redu biraju grad, a panel dobija njegove podatke i cijenu', async (t) => {
  const view = await open();
  t.after(() => view.unmount());
  assert.match(panel(view).textContent, /Niš.*Izgradi univerzitet · 150\.000 EUR/);
  assert.equal(view.container.querySelector('thead').querySelectorAll('th').length, 4);
  assert.doesNotMatch(view.container.textContent, /Za univ\./);
  await click(rows(view)[1]);
  assert.deepEqual(chosen(view), ['Čačak']);
  assert.match(panel(view).textContent, /Čačak.*Stanovnici2\.000.*Univerziteti2ukupno nivoa 5.*Izgradi univerzitet · 300\.000 EUR.*Univerziteti grada \(2\).*U kasi nedostaje 100\.000 EUR/);
  assert.match(view.location.search, /universityCity=2/);
  const [first] = rows(view);
  assert.equal(first.getAttribute('tabindex') ?? String(first.tabIndex), '0');
  await React.act(async () => first.focus());
  await press('Enter');
  assert.deepEqual(chosen(view), ['Niš']);
  assert.match(first.querySelector('a').getAttribute('href'), /^\/simulations\/1\/cities\/1/, 'ime i dalje otvara grad');
});

test('izbor ostaje pri sortiranju i pretrazi', async (t) => {
  const view = await open('/simulations/1/states/1?tab=people&universityCity=2');
  t.after(() => view.unmount());
  assert.deepEqual(names(view), ['Niš', 'Čačak', 'Pirot']);
  await click(view.container.querySelector('[data-sort="population"]'));
  assert.deepEqual(names(view), ['Pirot', 'Čačak', 'Niš']);
  assert.deepEqual(chosen(view), ['Čačak']);
  assert.match(panel(view).textContent, /Čačak/);
  assert.match(view.location.search, /universityCity=2/);
});

test('okupiran i tuđi grad pokazuju razlog, a kasa se navodi samo kad je iz ove države', async (t) => {
  const view = await open('/simulations/1/states/1?tab=people&universityCity=3');
  t.after(() => view.unmount());
  assert.match(panel(view).textContent, /Pirot.*Okupiran.*Grad je okupiran\. Univerzitet se može graditi tek kad okupacija prestane\./);
  assert.doesNotMatch(panel(view).querySelector('.ks-people-city-actions').innerHTML ?? '', /university=new/);
  const base = { city: city(1, 'Niš'), state: record.state };
  const foreign = describeCityUniversity({ ...base, path: '', canOpen: false });
  assert.match(foreign.reason, /upravlja druga država/);
  assert.deepEqual([foreign.buildPath, foreign.listPath, foreign.fund], ['', '', null]);
  const other = describeCityUniversity({ ...base, path: '/simulations/1/cities/1?payer=confederation', canOpen: true, isStatePaying: false });
  assert.deepEqual([other.fund, other.reason, other.buildPath], [null, null, '/simulations/1/cities/1?payer=confederation&tab=universities&university=new']);
  assert.equal(describeCityUniversity({ ...base, path: '/x', canOpen: true }).reason, null);
});
