import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1456 (Issue #909): veličina teksta i otvaranje Hronike mijenjaju se odmah i pamte na računaru.
const file = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const load = (path) => loadFrontendModule(file(path));
const { chronicleOpening, createChoice, installScreenPreferences, textSize } = load('utils/screenPreferences.js');
const { buildSettingsItems } = load('utils/settingsMenuUi.js');
const { announceTurnAdvanced } = load('utils/chronicleUi.js');
const SettingsScreen = load('components/home/SettingsScreen.jsx').default;
const ChroniclePopup = load('components/chronicle/ChroniclePopup.jsx').default;
const { ToastProvider } = load('components/ui/index.js');
const h = React.createElement;
const KEYS = ['armiskop.textSize', 'armiskop.chronicleOpening', 'armiskop.chronicle.read.9'];

document.documentElement.dataset ??= {};

function reset() {
  KEYS.forEach((key) => localStorage.removeItem(key));
  installScreenPreferences();
}

test('oštećen ili nedostupan zapis vraća podrazumijevano', (t) => {
  t.after(reset);
  localStorage.setItem('armiskop.textSize', '{ogromna');
  localStorage.setItem('armiskop.chronicleOpening', 'nikad');
  installScreenPreferences();
  assert.deepEqual([textSize.get(), chronicleOpening.get()], ['normal', 'open']);
  assert.equal(document.documentElement.dataset.textSize, 'normal');
  assert.equal(textSize.apply('džinovska'), 'normal');

  const original = globalThis.localStorage;
  const broken = { getItem() { throw new Error('zabranjeno'); }, setItem() { throw new Error('zabranjeno'); } };
  Object.defineProperty(globalThis, 'localStorage', { value: broken, configurable: true, writable: true });
  try {
    const choice = createChoice({ storageKey: 'x', values: ['a', 'b'] });
    assert.equal(choice.install(), 'a');
    assert.equal(choice.apply('b'), 'b');
    assert.equal(choice.get(), 'b', 'izbor važi i bez pamćenja');
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { value: original, configurable: true, writable: true });
  }
});

test('Podešavanja mijenjaju oba izbora odmah i pamte ih, a kretanje se ne nudi', async (t) => {
  reset();
  const view = await mount(h(SettingsScreen, { onBack() {} }));
  t.after(async () => { await view.unmount(); reset(); });
  const pick = (text) => click(findButton(view.container, text));
  await pick('Veličina teksta: Normalna');
  assert.equal(document.documentElement.dataset.textSize, 'large');
  assert.equal(localStorage.getItem('armiskop.textSize'), 'large');
  assert.ok(findButton(view.container, 'Veličina teksta: Veća'));
  await pick('Hronika poslije poteza: Otvori sama');
  assert.equal(localStorage.getItem('armiskop.chronicleOpening'), 'notice');
  assert.ok(findButton(view.container, 'Hronika poslije poteza: Samo obavijesti'));
  assert.ok(buildSettingsItems({ theme: 'pink' }).every(({ label }) => !/Kretanje/.test(label)));
});

test('uz „Samo obavijesti“ novo izdanje stiže kao jedno obavještenje sa vezom', async (t) => {
  const original = { fetch: globalThis.fetch, dispatchEvent: globalThis.dispatchEvent };
  let turnNumber = 5;
  globalThis.dispatchEvent = (event) => document.dispatchEvent(event);
  globalThis.fetch = async () => new Response(JSON.stringify({ data: { turnNumber, month: 5, year: 1960, headline: 'Mir na sjeveru', stats: [], briefs: [], stories: [], editorial: null, lead: null } }));
  localStorage.setItem('armiskop.chronicle.read.9', '4');
  chronicleOpening.apply('notice');
  const view = await mount(h(ToastProvider, null, h(ChroniclePopup, { simulationId: 9 })));
  t.after(async () => { await view.unmount(); Object.assign(globalThis, original); reset(); });
  const settle = () => React.act(() => new Promise((resolve) => setTimeout(resolve, 25)));
  await settle();
  const toasts = () => Array.from(document.body.querySelectorAll('.ui-toast'));
  assert.equal(Boolean(document.body.querySelector('.chronicle-modal')), false);
  assert.equal(toasts().length, 1);
  assert.match(toasts()[0].textContent, /Izašla je Hronika, broj 5.*Mir na sjeveru.*Otvori izdanje/);
  assert.match(toasts()[0].querySelector('a').getAttribute('href'), /^\/simulations\/9\/chronicle\?/);
  assert.equal(localStorage.getItem('armiskop.chronicle.read.9'), '5');
  await React.act(async () => announceTurnAdvanced(9));
  await settle();
  assert.equal(toasts().length, 1, 'isto izdanje se ne javlja dvaput');
  chronicleOpening.apply('open');
  turnNumber = 6;
  await React.act(async () => announceTurnAdvanced(9));
  await settle();
  assert.ok(document.body.querySelector('.chronicle-modal'), 'izbor važi od sljedećeg izdanja');
});

test('svako slovo u pikselima prati množilac veličine teksta', () => {
  const folder = file('styles/');
  for (const name of readdirSync(folder).filter((entry) => entry.endsWith('.css'))) {
    const css = readFileSync(`${folder}${name}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, value] of css.matchAll(/(?<![\w-])font(?:-size)?:([^;}]*)/g)) {
      const rest = value.replace(/calc\([\d.]+px \* var\(--ks-slovo\)\)/g, '');
      assert.doesNotMatch(rest, /\d(?:\.\d+)?px/, `${name}: ${value.trim()}`);
    }
  }
});
