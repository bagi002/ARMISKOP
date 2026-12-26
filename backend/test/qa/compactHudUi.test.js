import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { stateDeskSwitchPath } from '../../../frontend/src/utils/stateDeskUi.js';

// REQ-SW-1348 (Issue #860): jedan red odredišta, jedna traka modula i izmjerena visina gornje trake.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const load = (path) => loadFrontendModule(src(path));
const h = React.createElement;
const styleFiles = readdirSync(src('styles')).filter((name) => name.endsWith('.css'));
const css = (name) => readFileSync(src(`styles/${name}`), 'utf8');

const GROUPS = [{ key: 'state', label: 'Država', items: [
  { key: 'overview', label: 'Pregled' }, { key: 'economy', label: 'Ekonomija' }, { key: 'relations', label: 'Odnosi' }
] }];
const UPRISING = [{ ...GROUPS[0], items: [...GROUPS[0].items, { key: 'uprising', label: 'Ustanak' }] }];
const STATE = { id: 7, name: 'Republika Primorje', color: '#4786AD', members: [] };

async function mountBar(t, { slot = false, ...props }) {
  const StateDeskBar = load('components/state/StateDeskBar.jsx').default;
  const { DeskContextProvider } = load('context/DeskContextSlot.jsx');
  function Frame({ children }) {
    const [node, setNode] = React.useState(null);
    return h('div', null, h('div', { className: 'druga-traka', ref: setNode }),
      h('div', { className: 'ekran' }, h(DeskContextProvider, { value: slot ? node : null }, children)));
  }
  const header = { state: STATE, simulationId: 4, directoryReturnTo: '/simulations/4/states', tiles: [] };
  const view = await mount(h(Frame, null, h(StateDeskBar, { header, groups: GROUPS, activeKey: 'relations', onSelect() {}, ...props })));
  t.after(() => view.unmount());
  return view.container;
}

test('SP i MP: ime države i povratak su u drugoj traci, a sekcije se ne ponavljaju', async (t) => {
  const container = await mountBar(t, { slot: true, sectionsInHud: true });
  const context = container.querySelector('.druga-traka');
  assert.match(context.textContent, /Republika Primorje/);
  assert.match(context.textContent, /Nazad na države/);
  assert.doesNotMatch(container.textContent, /Ekonomija|Odnosi/);
  assert.ok(!container.querySelector('.ekran').querySelector('.ks-strip'));
  assert.equal(container.querySelector('h1').textContent, STATE.name);
});

test('Ustanak ostaje dostupan jer nije među odredištima', async (t) => {
  const container = await mountBar(t, { slot: true, sectionsInHud: true, groups: UPRISING });
  assert.match(container.querySelector('.druga-traka').textContent, /Ustanak/);
  assert.doesNotMatch(container.textContent, /Ekonomija/);
});

test('GM nema drugu traku, pa sve sekcije ostaju na ekranu', async (t) => {
  const container = await mountBar(t, { groups: UPRISING });
  assert.equal(container.querySelector('.druga-traka').textContent, '');
  assert.match(container.querySelector('.ekran').textContent, /Pregled.*Ekonomija.*Odnosi.*Ustanak/);
});

test('prelazak na drugu državu čuva sekciju, i na Odnosima', () => {
  assert.equal(stateDeskSwitchPath('/simulations/4/states/9', 'relations'), '/simulations/4/states/9?tab=relations');
  assert.equal(stateDeskSwitchPath('/simulations/4/states/9', 'economy'), '/simulations/4/states/9?tab=economy');
  assert.equal(stateDeskSwitchPath('/simulations/4/states/9', 'overview'), '/simulations/4/states/9');
});

test('visina gornje trake se mjeri, prati promjenu i briše se pri izlasku', async (t) => {
  const useHudHeight = load('hooks/useHudHeight.js').default;
  const { ResizeObserver: observerBefore } = globalThis;
  const { style } = document.documentElement;
  const original = { set: style.setProperty, remove: style.removeProperty };
  const shown = new Map();
  style.setProperty = (name, value) => shown.set(name, value);
  style.removeProperty = (name) => shown.delete(name);
  t.after(() => {
    globalThis.ResizeObserver = observerBefore;
    if (!observerBefore) delete globalThis.ResizeObserver;
    for (const [key, value] of [['setProperty', original.set], ['removeProperty', original.remove]]) {
      if (value) style[key] = value; else delete style[key];
    }
  });
  const holder = {};
  function Header() {
    const ref = useHudHeight();
    return h('header', { ref: (node) => { ref.current = node; if (node) node.offsetHeight = holder.height; } });
  }

  delete globalThis.ResizeObserver;
  holder.height = 102;
  const plain = await mount(h(Header));
  assert.equal(shown.size, 0, 'bez ResizeObserver-a važi vrijednost iz CSS-a');
  await plain.unmount();

  let resize;
  let connected = false;
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe(node) { this.node = node; connected = true; }
    disconnect() { connected = false; }
  };
  const view = await mount(h(Header));
  assert.equal(shown.get('--gs-hud-height'), '102px');
  view.container.querySelector('header').offsetHeight = 60;
  resize();
  assert.equal(shown.get('--gs-hud-height'), '60px');
  await view.unmount();
  assert.equal(connected, false);
  assert.equal(shown.size, 0);
});

test('traka modula drži naslov, kartice, sažetak i radnje u jednom zaglavlju', async (t) => {
  const { ModuleBar } = load('components/komanda/index.js');
  const view = await mount(h(ModuleBar, {
    title: 'Vlada', note: '3 od 8 mjesta popunjeno', tabs: h('p', null, 'Kabinet'), factsLabel: 'Sažetak',
    facts: [{ label: 'Kasa', value: '900 EUR', tone: 'good' }]
  }, h('button', { type: 'button' }, 'Otvori mapu')));
  t.after(() => view.unmount());
  const bar = view.container.querySelector('.ks-bar');
  assert.equal(bar.querySelector('h1').textContent, 'Vlada');
  for (const [part, text] of [['.ks-bar-title', '3 od 8'], ['.ks-bar-tabs', 'Kabinet'], ['.ks-bar-facts', '900 EUR'], ['.ks-bar-actions', 'Otvori mapu']]) {
    assert.ok(bar.querySelector(part).textContent.includes(text), part);
  }
  assert.ok(bar.querySelector('.ks-tone-good'));
});

test('raspuštanje konfederacije je jednom na Odnosima, u traci modula', async (t) => {
  const RelationsDesk = load('components/diplomacy/relations/RelationsDesk.jsx').default;
  const view = await mount(h(RelationsDesk, {
    simulationId: 4, stateId: 7, canAct: true, handlers: {}, dissolution: h('b', null, 'Mirno raspuštanje konfederacije'),
    view: {
      panel: 'treaties', update() {}, attention: { total: 0 }, names: {}, context: { access: {} },
      record: { states: [], relations: [], treaties: [], offers: [], wars: [] },
      tabs: [{ key: 'states', label: 'Države' }, { key: 'archive', label: 'Arhiva odnosa' }]
    }
  }));
  t.after(() => view.unmount());
  assert.equal(view.container.textContent.match(/raspuštanje/gi).length, 1);
  assert.match(view.container.querySelector('.ks-relations-bar').textContent, /Mirno raspuštanje/);
});

test('zaglavlja tabele gradova Naroda stoje iznad svojih vrijednosti', async (t) => {
  const Table = load('components/state/StatePeopleCitiesTable.jsx').default;
  const city = { id: 3, name: 'Varoš', stateId: 7, population: 5400, unemploymentPercent: 12.5, universityCount: 2, universityLevelTotal: 6 };
  const view = await mount(h(Table, { simulationId: 4, cities: [city] }));
  t.after(() => view.unmount());
  const labels = view.container.querySelector('thead').querySelectorAll('th').map((cell) => cell.textContent);
  const values = view.container.querySelector('tbody').querySelectorAll('td').map((cell) => cell.textContent);
  const under = (label) => values[labels.findIndex((text) => text.startsWith(label))];
  assert.match(under('Grad'), /Varoš/);
  assert.match(under('Stanovnika'), /5\.400/);
  assert.match(under('Nezaposlenost'), /12,5/);
  assert.match(under('Univ.'), /2/);
});

test('Komandni sto nema uvećanje prikaza ni pravila za ekrane na kojima se igra ne igra', () => {
  for (const name of styleFiles) assert.doesNotMatch(css(name), /[\s;{]zoom:/, name);
  for (const name of styleFiles.filter((file) => file.startsWith('ks-') && !file.startsWith('ks-entry-'))) {
    assert.doesNotMatch(css(name), /@(?:media|container)[^{]*(?:width|height)/, name);
  }
});
