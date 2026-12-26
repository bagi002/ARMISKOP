import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, loadFrontendModule, mount, press, requireFrontend } from '../helpers/frontendDomHarness.js';

// Brza pretraga u ljusci igre (REQ-SW-1440, Issue #891): prečica, izbor, fokus i zatvorena vrata preko drugog prozora.
const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const Shell = load('components/shell/GameShell.jsx').default;
const { TutorialProvider } = load('tutorial/TutorialContext.jsx');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { ConfirmProvider } = load('components/ui/ConfirmProvider.jsx');
const { declineTutorial } = load('tutorial/tutorialProgressUi.js');
const { Simulate } = requireFrontend('react-dom/test-utils');
const h = React.createElement;
const ID = 891;
const ROOT = `/simulations/${ID}`;
const STATES = [{ id: 3, playerId: 1, name: 'Republika Alfa', budget: 1000 }, { id: 4, name: 'Beta' }];
const CITIES = [{ id: 11, name: 'Đakovo', stateId: 3, stateName: 'Republika Alfa' }, { id: 12, name: 'Niš', stateId: 4, stateName: 'Beta' }];
const settle = () => React.act(() => new Promise((resolve) => setTimeout(resolve, 20)));

async function open(t) {
  const originalFetch = globalThis.fetch;
  const players = [{ id: 1, name: 'Ana' }];
  const writes = [];
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname.slice(4);
    if (options.method && options.method !== 'GET') writes.push(path);
    const data = path === ROOT ? { id: ID, mode: 'single_player', players, states: STATES, armies: [], name: 'Balkanika', turnNumber: 1, hasMap: true }
      : path.endsWith('/status') ? { players, proposals: [], turnNumber: 1 }
        : path.endsWith('/finances') ? { state: STATES[0], incomeForecast: { total: 100 }, obligations: { total: 10 } }
          : path.endsWith('/economy') ? { cities: CITIES, states: STATES } : path.endsWith('/factories') ? { factories: [] } : { pending: [], turnNumber: 1 };
    return new Response(JSON.stringify({ data }));
  };
  declineTutorial(ID);
  localStorage.setItem(`armiskop.multiplayer.seat.${ID}`, '1');
  const view = await mount(h(ConfirmProvider, null, h(MultiplayerProvider, { simulationId: ID },
    h(TutorialProvider, { simulationId: ID }, h(Shell, { simulationId: ID }, h('label', null, 'Bilješka', h('input', { className: 'note' }))))
  )), { path: ROOT });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = originalFetch;
    localStorage.removeItem(`armiskop.multiplayer.seat.${ID}`);
    localStorage.removeItem(`armiskop:tutorial:v1:${ID}`);
    localStorage.removeItem(`armiskop.recent-places.${ID}.1`);
  });
  return { view, writes };
}

async function shortcut(extra = { ctrlKey: true }) {
  const event = Object.assign(new Event('keydown', { bubbles: true, cancelable: true }), { key: 'k', ...extra });
  await React.act(async () => { document.activeElement.dispatchEvent(event); });
  await settle();
  return event;
}
const input = () => document.body.querySelector('.qs-input');
const type = async (value) => {
  await React.act(async () => { input().value = value; Simulate.change(input(), { target: { value } }); });
};
const options = () => document.body.querySelectorAll('.qs-option');
const selected = () => options().find((option) => option.getAttribute('aria-selected') === 'true');

test('Ctrl+K i Cmd+K otvaraju pretragu i iz polja, a Esc vraća fokus', async (t) => {
  const { view } = await open(t);
  const note = view.container.querySelector('.note');
  for (const extra of [{ ctrlKey: true }, { metaKey: true }]) {
    note.focus();
    const event = await shortcut(extra);
    assert.ok(event.defaultPrevented);
    assertSameNode(document.activeElement, input());
    assert.equal(input().getAttribute('role'), 'combobox');
    await press('Escape');
    assert.equal(input(), null);
    assertSameNode(document.activeElement, note);
  }
});

test('strelice i Enter otvaraju izabrani rezultat, a čitač dobija broj rezultata', async (t) => {
  const { view, writes } = await open(t);
  await click(view.container.querySelector('.gs-search-button'));
  await settle();
  await type('djak');
  assert.match(document.body.querySelector('.qs-status').textContent, /Rezultata: 2\./);
  assert.match(selected().textContent, /Đakovo/);
  assert.equal(input().getAttribute('aria-activedescendant'), selected().getAttribute('id'));
  await press('ArrowDown');
  assert.match(selected().textContent, /Prikaži na mapi: Đakovo/);
  await press('ArrowDown');
  await press('Enter');
  await settle();
  assert.equal(input(), null);
  assert.equal(view.location.pathname, `${ROOT}/cities/11`);
  assert.deepEqual(writes, []);
});

test('Završi potez samo fokusira dugme, a Podešavanja otvaraju meni preko koga pretraga ne ide', async (t) => {
  const { view, writes } = await open(t);
  await shortcut();
  await type('zavrsi potez');
  await press('Enter');
  await settle();
  assertSameNode(document.activeElement, view.container.querySelector('.gs-turn-button'));
  assert.deepEqual(writes, []);
  await shortcut();
  await type('podesavanja');
  await press('Enter');
  await settle();
  assert.match(view.container.querySelector('.gs-pause').textContent, /Podešavanja/);
  const event = await shortcut();
  assert.ok(event.defaultPrevented);
  assert.equal(input(), null);
});
