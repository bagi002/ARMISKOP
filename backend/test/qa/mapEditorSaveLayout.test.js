import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { computeLayoutResult } from '../../../frontend/src/utils/mapLayoutCompute.js';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// REQ-SW-1217 (#590): mapa se čuva i sa koraka „Države“; čuvanje samo zatraži raspored i sačeka ga.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { default: MapEditorPage } = loadFrontendModule(src('pages/MapEditorPage.jsx'));
const { Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;
const state = (name) => ({ name, startingBudgetEur: 1000000, territoryKm2: 20000 });
const template = (id) => ({ id, name: 'Dvije obale', suggestedStartYear: 1950, states: [state('Alfa'), state('Beta')] });

// Pozadinski radnik na koji test odgovara: compute() računa pravi raspored za posljednji zahtjev.
class HeldWorker {
  static requests = [];
  static current = null;
  constructor() { HeldWorker.current = this; }
  postMessage(message) { HeldWorker.requests.push(message); this.last = message; }
  terminate() {}
}
const compute = () => React.act(async () => {
  const { id, request } = HeldWorker.current.last;
  HeldWorker.current.onmessage({ data: { id, result: computeLayoutResult(request) } });
});
// Generator dopuni položaje država, pa raspored traži još jedan krug.
async function finishLayout() {
  let done;
  do { done = HeldWorker.requests.length; await compute(); } while (HeldWorker.requests.length > done);
}

async function openEditor(t, path) {
  globalThis.Worker = HeldWorker;
  globalThis.history ??= { state: { idx: 0 }, go() {} };
  HeldWorker.requests = [];
  const answer = holdFetch();
  const held = globalThis.fetch;
  const writes = [];
  globalThis.fetch = (url, options = {}) => {
    if (options.method) writes.push({ method: options.method, body: JSON.parse(options.body) });
    return held(url, options);
  };
  const view = await mount(h(Routes, null, h(Route, { path: '/maps/new', element: h(MapEditorPage) }), h(Route, { path: '/maps/:mapId/edit', element: h(MapEditorPage) })), { path });
  t.after(async () => { await view.unmount(); delete globalThis.Worker; });
  const text = () => view.container.textContent;
  const type = (element, value) => React.act(async () => {
    const props = element[Object.keys(element).find((key) => key.startsWith('__reactProps'))];
    props.onChange({ target: { value }, currentTarget: { value } });
  });
  const field = (name) => view.container.querySelector(`[name="${name}"]`);
  const save = () => click(findButton(view.container, 'Sačuva') ?? findButton(view.container, 'Čuvanje'));
  return { answer, view, writes, text, type, field, save };
}

test('postojeća mapa: izmjena na koraku Države se sačuva, a uređivanje samo po sebi ne računa raspored', async (t) => {
  const { answer, view, writes, text, type, field, save } = await openEditor(t, '/maps/moja-3/edit');
  await answer('GET', '/maps/moja-3', { data: { id: 'moja-3', name: 'Dvije obale', source: 'custom', template: template('moja-3') } });
  assert.match(view.container.querySelector('#me-step-title, [id="me-step-title"]').textContent, /Države/);
  await type(field('map-name'), 'Nove obale');
  assert.equal(HeldWorker.requests.length, 0, 'na koraku Države se raspored ne računa');
  assert.match(text(), /Mapa je spremna za čuvanje\. Raspored se izračuna pri čuvanju\./);
  await save();
  assert.equal(HeldWorker.requests.length, 1, 'čuvanje je zatražilo raspored');
  assert.match(text(), /Čuvanje…/);
  assert.equal(writes.length, 0);
  await finishLayout();
  assert.deepEqual(writes.map(({ method, body }) => [method, body.name]), [['PUT', 'Nove obale']]);
  assert.deepEqual(Object.keys(writes[0].body.map.anchors).sort(), ['s0', 's1'], 'položaji rasporeda su u mapi');
  await answer('PUT', '/maps/moja-3', { data: { id: 'moja-3', name: 'Nove obale' } });
  assert.match(text(), /Mapa „Nove obale“ je sačuvana\./);
  assert.match(view.container.querySelector('.me-status').textContent, /Sačuvano/);
  const count = HeldWorker.requests.length;
  await type(field('map-name'), 'Treće obale');
  assert.equal(HeldWorker.requests.length, count, 'poslije čuvanja se opet ne računa pri svakoj izmjeni');
});

test('nova mapa od ugrađene osnove: unos tokom čekanja ulazi u sačuvanu mapu, dupli pritisak šalje jedan zahtjev', async (t) => {
  const { answer, view, writes, text, type, field, save } = await openEditor(t, '/maps/obale/edit');
  await answer('GET', '/maps/obale', { data: { id: 'obale', name: 'Dvije obale', source: 'builtin', template: template('obale') } });
  await save();
  await type(field('map-description'), 'Dopisano');
  await save();
  await finishLayout();
  assert.deepEqual(writes.map(({ method, body }) => [method, body.name, body.description]), [['POST', 'Dvije obale (izmjena)', 'Dopisano']]);
  await answer('POST', '/maps', { data: { id: 'moja-9', name: 'Dvije obale (izmjena)' } });
  assert.equal(view.location.pathname, '/maps/moja-9/edit');
  assert.match(view.container.querySelector('.me-status').textContent, /Sačuvano/);
  assert.doesNotMatch(text(), /još nisu sačuvane/);
});

test('stvarna prepreka ima poruku odmah, i kad nastane tokom čekanja', async (t) => {
  const { answer, writes, text, type, field, save } = await openEditor(t, '/maps/moja-3/edit');
  await answer('GET', '/maps/moja-3', { data: { id: 'moja-3', name: 'Dvije obale', source: 'custom', template: template('moja-3') } });
  await type(field('map-name'), '');
  await save();
  assert.match(text(), /Mapa mora imati ime\./);
  assert.equal(HeldWorker.requests.length, 0);
  await type(field('map-name'), 'Obale');
  await save();
  assert.match(text(), /Čuvanje…/);
  await type(field('map-name'), ' ');
  assert.match(text(), /Mapa mora imati ime\./);
  assert.doesNotMatch(text(), /Čuvanje…/);
  await finishLayout();
  assert.equal(writes.length, 0);
});

for (const [label, fail, reason] of [
  ['greška računanja', () => HeldWorker.current.onmessage({ data: { id: HeldWorker.current.last.id, error: 'Nema dovoljno kopna.' } }), /Nema dovoljno kopna\./],
  ['pad radnika', () => HeldWorker.current.onerror(), /Raspored mape nije izračunat\./]
]) {
  test(`${label} završava čekanje porukom, a ispravljena mapa se može sačuvati`, async (t) => {
    const { answer, view, writes, text, save } = await openEditor(t, '/maps/moja-3/edit');
    await answer('GET', '/maps/moja-3', { data: { id: 'moja-3', name: 'Dvije obale', source: 'custom', template: template('moja-3') } });
    await save();
    await React.act(async () => fail());
    assert.match(text(), reason);
    assert.match(text(), /Mapa nije sačuvana\./);
    assert.doesNotMatch(text(), /Čuvanje…/);
    assert.equal(writes.length, 0);
    await click(findButton(view.container, 'Raspored'));
    await finishLayout();
    await save();
    assert.deepEqual(writes.map((write) => write.method), ['PUT']);
  });
}
