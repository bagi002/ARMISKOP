import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1475 (Issue #1108): karta na Središtu ostaje vidljiva kad se na kraju poteza obriše dijeljeni zapis mape.
const SRC = fileURLToPath(new URL('../../../frontend/src/', import.meta.url));
const load = (name) => loadFrontendModule(path.join(SRC, name));
const h = React.createElement;
const useMapPreview = load('hooks/useMapPreview.js').default;
const MapPreview = load('components/headquarters/MapPreview.jsx').default;
const cache = load('utils/simulationSharedCache.js');
const memory = load('utils/screenMemory.js');

const map = (name) => ({
  map: { cols: 3, rows: 3, landCells: [0, 1, 3, 4], holders: [2, 2, 3, 3], officials: [2, 2, 3, 3], rivers: [], lakes: [] },
  states: [{ id: 2, name, color: '#334455' }, { id: 3, name: 'Beta', color: '#884422' }], cities: [], battles: []
});
let render;
function Screen({ initial }) {
  const [props, setProps] = React.useState(initial);
  render = (next) => React.act(() => setProps((current) => ({ ...current, ...next })));
  const preview = useMapPreview(props.id, { enabled: props.enabled, seat: props.seat, turnNumber: props.turn });
  return h('div', null, h('i', { 'data-record': preview.record?.states[0].name ?? '' }), h(MapPreview, { simulationId: props.id, preview }));
}
const shown = (view) => view.container.querySelector('[data-record]').getAttribute('data-record');
const advanceTurn = () => { cache.invalidateSimulationCache(5); memory.clearScreenMemory(5); };

test('kraj poteza i istek zapisa ne prikazuju poruku da partija nema mapu', async (t) => {
  const answer = holdFetch();
  const view = await mount(h(Screen, { initial: { id: 5, seat: 1, turn: 8, enabled: true } }));
  t.after(() => view.unmount());
  assert.match(view.container.textContent, /Učitavanje karte/);
  await answer('GET', '/simulations/5/map', { data: map('Alfa') });
  assert.equal(shown(view), 'Alfa');

  // Potez je završen, a zapis partije još nosi stari broj poteza.
  advanceTurn();
  await render({ enabled: false });
  assert.equal(shown(view), 'Alfa');
  assert.doesNotMatch(view.container.textContent, /nema mapu/);

  await render({ enabled: true, turn: 9 });
  assert.equal(shown(view), 'Alfa', 'stara karta stoji dok nova stiže');
  await answer('GET', '/simulations/5/map', { data: map('Nova Alfa') });
  assert.equal(shown(view), 'Nova Alfa');
});

test('karta drugog sjedišta se ne prenosi', async (t) => {
  const answer = holdFetch();
  const view = await mount(h(Screen, { initial: { id: 6, seat: 1, turn: 1, enabled: true } }));
  t.after(() => view.unmount());
  await answer('GET', '/simulations/6/map', { data: map('Alfa') });
  cache.invalidateSimulationCache(6);
  memory.clearScreenMemory(6);
  await render({ seat: 2 });
  assert.equal(shown(view), '');
  assert.match(view.container.textContent, /Učitavanje karte/);
});

test('partija koja stvarno nema mapu to i dalje kaže', async (t) => {
  const answer = holdFetch();
  const view = await mount(h(Screen, { initial: { id: 7, seat: null, turn: 1, enabled: true } }));
  t.after(() => view.unmount());
  await answer('GET', '/simulations/7/map', { data: { map: null, states: [{ name: 'A' }] } });
  assert.match(view.container.textContent, /Partija nema mapu/);
});
