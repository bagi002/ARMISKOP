import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1414 (Issue #903): promjena podataka se vidi, a tačna vrijednost je uvijek odmah u DOM-u.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const h = React.createElement;

function frames(t, { reduced = false } = {}) {
  const saved = { raf: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame, media: globalThis.matchMedia };
  let queue = new Map();
  let id = 0;
  let now = 0;
  globalThis.requestAnimationFrame = (callback) => { queue.set(++id, callback); return id; };
  globalThis.cancelAnimationFrame = (key) => queue.delete(key);
  globalThis.matchMedia = () => ({ matches: reduced });
  t.after(() => { globalThis.requestAnimationFrame = saved.raf; globalThis.cancelAnimationFrame = saved.cancel ?? (() => {}); globalThis.matchMedia = saved.media; });
  return {
    pending: () => queue.size,
    tick: (ms) => React.act(async () => {
      now += ms;
      const current = queue;
      queue = new Map();
      current.forEach((callback) => callback(now));
    })
  };
}

async function mountNumber(t, initial) {
  const { CountingNumber } = load('components/ui/index.js');
  let update;
  function Host() {
    const [props, setProps] = React.useState(initial);
    update = setProps;
    return h('b', null, h(CountingNumber, { ...props, format: (value) => String(Math.round(value)) }));
  }
  const view = await mount(h(Host));
  t.after(() => view.unmount());
  const host = view.container.querySelector('b');
  return {
    set: (props) => React.act(async () => update(props)),
    exact: () => (host.children.length ? host.children[0].textContent : host.textContent),
    shown: () => (host.children.length ? host.children[1].textContent : host.textContent)
  };
}

test('odbrojavanje: krivulja kreće od stare vrijednosti i staje tačno na novoj', () => {
  const { COUNT_MS, countValue } = load('utils/dataMotion.js');
  assert.ok(COUNT_MS <= 600);
  assert.equal(countValue(100, 200, 0), 100);
  assert.ok(countValue(100, 200, 200) > 100 && countValue(100, 200, 200) < 200);
  assert.equal(countValue(0.1, 1234.567, COUNT_MS), 1234.567);
  assert.ok(countValue(200, -50, 300) < 200, 'radi i naniže');
});

test('kasa: prvo učitavanje stoji, čitač odmah ima tačan broj, brze promjene završavaju tačno', async (t) => {
  const clock = frames(t);
  const number = await mountNumber(t, { value: 1000, subject: 1 });
  assert.equal(clock.pending(), 0, 'prvo učitavanje se ne animira');
  await number.set({ value: 5000, subject: 1 });
  assert.deepEqual([number.exact(), number.shown()], ['5000', '1000']);
  await clock.tick(16);
  await clock.tick(200);
  const middle = Number(number.shown());
  assert.ok(middle > 1000 && middle < 5000);
  await number.set({ value: 2000, subject: 1 });
  assert.deepEqual([number.exact(), Number(number.shown())], ['2000', middle], 'nastavlja od prikazanog broja');
  await clock.tick(16);
  await clock.tick(700);
  assert.deepEqual([number.exact(), number.shown(), clock.pending()], ['2000', '2000', 0]);
});

test('kasa: druga država, ista zaokružena vrijednost i smanjeno kretanje ne odbrojavaju', async (t) => {
  const clock = frames(t);
  const number = await mountNumber(t, { value: 1000, subject: 1 });
  await number.set({ value: 70, subject: 2 });
  assert.deepEqual([number.shown(), clock.pending()], ['70', 0]);
  await number.set({ value: 70.3, subject: 2 });
  assert.equal(clock.pending(), 0);
  globalThis.matchMedia = () => ({ matches: true });
  await number.set({ value: 900, subject: 2 });
  assert.deepEqual([number.shown(), clock.pending()], ['900', 0]);
});

test('red: zasvijetli samo kad se prikazan broj promijeni poslije radnje, i poslije ponovnog montiranja', async (t) => {
  const { DataTable } = load('components/ui/index.js');
  const { SIMULATION_CHANGED_EVENT } = load('utils/simulationChangeEvents.js');
  const columns = [{ key: 'name', label: 'Ime' }, { key: 'sum', label: 'Iznos', numeric: true, render: (row) => String(Math.round(row.sum)) }];
  let update;
  function Host() {
    const [state, setState] = React.useState({ key: 0, sums: [10, 20], name: 'A' });
    update = setState;
    return h(DataTable, { key: state.key, label: 'Kase', columns, rows: state.sums.map((sum, index) => ({ id: index, name: state.name, sum })) });
  }
  const view = await mount(h(Host));
  t.after(() => view.unmount());
  const set = (state) => React.act(async () => update(state));
  const changed = () => view.container.querySelectorAll('tr').filter((row) => row.getAttribute('data-changed') !== null).map((row) => row.textContent);

  await set({ key: 0, sums: [11, 20], name: 'A' });
  assert.deepEqual(changed(), [], 'filter ili nacrt bez promjene partije');
  document.dispatchEvent(new CustomEvent(SIMULATION_CHANGED_EVENT, { detail: { simulationId: 1 } }));
  await set({ key: 0, sums: [11.2, 21], name: 'B' });
  assert.deepEqual(changed(), ['B21'], 'ista zaokružena vrijednost i promjena teksta ne označavaju red');
  await set({ key: 1, sums: [15, 21], name: 'B' });
  assert.deepEqual(changed(), ['B15'], 'poslije poteza se ekran ponovo montira');
});

test('traka: prvi prikaz stoji, a poslije ponovnog montiranja klizi od ranije vrijednosti', async (t) => {
  const clock = frames(t);
  const { FillBar } = load('components/ui/index.js');
  let update;
  function Host() {
    const [state, setState] = React.useState({ key: 0, ratio: 0.2 });
    update = setState;
    return h(FillBar, { key: state.key, ratio: state.ratio, motionKey: 'proba' });
  }
  const view = await mount(h(Host));
  t.after(() => view.unmount());
  const width = () => view.container.querySelector('.ui-fill-value').getAttribute('width');
  assert.deepEqual([width(), clock.pending()], ['20', 0]);
  await React.act(async () => update({ key: 1, ratio: 0.9 }));
  assert.equal(width(), '20', 'kreće od stare popune');
  assert.match(view.container.querySelector('svg').getAttribute('aria-label'), /90%/, 'čitač odmah ima tačnu vrijednost');
  await clock.tick(16);
  await clock.tick(16);
  assert.equal(width(), '90');
});

test('traka odnosa prelazi preko sredine bez promjene širine', async (t) => {
  const Meter = load('components/diplomacy/relations/RelationMeter.jsx').default;
  const view = await mount(h(Meter, { value: -60, label: 'Odnos' }));
  t.after(() => view.unmount());
  const meter = view.container.querySelector('.rel-meter');
  assert.equal(meter.getAttribute('aria-valuenow'), '-60');
  assert.match(meter.getAttribute('class') ?? meter.className, /is-negative/);
});
