import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1186 (#559): potvrda brisanja zaustavlja prečice biblioteke, a fokus se po zatvaranju vraća na pravo mjesto.

const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { default: LoadGameScreen } = loadFrontendModule(src('components/home/LoadGameScreen.jsx'));
const { default: MapsScreen } = loadFrontendModule(src('components/home/MapsScreen.jsx'));
const { keepMenuSelection } = loadFrontendModule(src('utils/mainMenuUi.js'));

const NAMES = ['Prva', 'Druga', 'Treća'];
const games = (names) => names.map((name) => ({
  id: 3 - NAMES.indexOf(name), name, mode: 'single_player', turnNumber: 1, currentMonth: 1, startYear: 1950, stateCount: 2, mapName: 'Nepoznata', lastPlayedAt: '2026-12-19 10:00:00', players: []
}));
const maps = (names) => names.map((name) => ({
  id: `moja-${NAMES.indexOf(name)}`, name, source: 'custom', stateCount: 2, totalKm2: 1000, recommendedPlayers: { min: 1, max: 2 }, updatedAt: `2026-12-${19 - NAMES.indexOf(name)} 10:00:00`
}));

const SCREENS = [
  { title: 'partije', Screen: LoadGameScreen, button: 'Obriši partiju', list: (names) => ['GET', '/simulations', { data: games(names) }], id: (name) => `/simulations/${3 - NAMES.indexOf(name)}` },
  { title: 'scenariji', Screen: MapsScreen, button: 'Obriši mapu', list: (names) => ['GET', '/maps', { data: maps(names) }], id: (name) => `/maps/moja-${NAMES.indexOf(name)}` }
];

async function openLibrary(t, { Screen, list, button, id, title }, names) {
  const answer = holdFetch();
  let backs = 0;
  const view = await mount(React.createElement(Screen, { onBack: () => { backs += 1; } }));
  t.after(() => view.unmount());
  await answer(...list(names));
  const order = view.container.querySelectorAll('.mm-library-name').map((element) => element.textContent);
  return {
    answer, view, order,
    backs: () => backs,
    dialog: () => document.body.querySelector('[role="dialog"]'),
    selected: () => view.container.querySelector('.mm-library-item.is-selected')?.querySelector('.mm-library-name').textContent,
    focused: () => document.activeElement.querySelector?.('.mm-library-name')?.textContent ?? document.activeElement.textContent,
    confirm: () => click(findButton(document.body.querySelector('[role="dialog"]'), button)),
    finishDelete: async (name, rest) => {
      await answer('DELETE', id(name), { data: {} });
      if (title === 'scenariji') await answer(...list(rest));
    }
  };
}

for (const config of SCREENS) {
  test(`${config.title}: dok je potvrda otvorena, prečice ne mijenjaju izbor ni fokus`, async (t) => {
    const library = await openLibrary(t, config, NAMES);
    assert.deepEqual(library.order, NAMES);
    await press('ArrowDown');
    assert.equal(library.selected(), 'Druga');
    await press('Delete');
    const confirmButton = document.activeElement;
    assert.ok(library.dialog().contains(confirmButton));
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'w', 'W', 's', 'S', 'Delete']) {
      await press(key);
      assert.equal(library.selected(), 'Druga', key);
      assertSameNode(document.activeElement, confirmButton, key);
      assert.match(library.dialog().textContent, /„Druga“/, key);
    }
    // Enter van dugmeta (fokus na body) ne smije otvoriti stavku ispod potvrde.
    confirmButton.blur();
    await press('Enter');
    assert.equal(library.view.location.pathname, '/');
    confirmButton.focus();
    // Tab kruži u potvrdi: sa posljednje kontrole na prvu.
    await press('Tab');
    assert.ok(library.dialog().contains(document.activeElement));
    assert.ok(document.activeElement !== confirmButton);
    await press('Escape');
    assert.equal(library.dialog(), null);
    assert.equal(library.backs(), 0, 'Esc zatvara samo potvrdu');
    assert.equal(library.focused(), 'Druga', 'fokus se vraća redu sa kog je pritisnut Del');
    await press('ArrowDown');
    assert.equal(library.focused(), 'Treća', 'prečice poslije zatvaranja opet rade');
    await press('Escape');
    assert.equal(library.backs(), 1);
  });

  test(`${config.title}: odustajanje vraća fokus dugmetu brisanja`, async (t) => {
    const library = await openLibrary(t, config, NAMES);
    const launcher = findButton(library.view.container, config.button);
    await click(launcher);
    await click(findButton(library.dialog(), 'Odustani'));
    assert.equal(library.dialog(), null);
    assertSameNode(document.activeElement, launcher);
  });

  test(`${config.title}: poslije brisanja fokus ide na susjedni red, a iz praznog spiska na njegovu radnju`, async (t) => {
    const library = await openLibrary(t, config, NAMES);
    await press('ArrowDown');
    await click(findButton(library.view.container, config.button));
    await library.confirm();
    await library.finishDelete('Druga', ['Prva', 'Treća']);
    assert.equal(library.dialog(), null);
    assert.equal(library.selected(), 'Treća');
    assert.equal(library.focused(), 'Treća', 'red na istom mjestu, ne dugme za brisanje sljedeće stavke');
    await press('Delete');
    await library.confirm();
    await library.finishDelete('Treća', ['Prva']);
    assert.equal(library.focused(), 'Prva', 'obrisan posljednji red: fokus ide na prethodni');
    await press('Delete');
    await library.confirm();
    await library.finishDelete('Prva', []);
    assert.match(document.activeElement.textContent, /^Nova (igra|mapa)$/);
  });

  test(`${config.title}: neuspjelo brisanje zadržava izbor i vraća fokus pokretaču`, async (t) => {
    const library = await openLibrary(t, config, NAMES);
    const launcher = findButton(library.view.container, config.button);
    await click(launcher);
    await library.confirm();
    await library.answer('DELETE', config.id('Prva'), { message: 'Brisanje nije uspjelo' }, 500);
    assert.match(library.view.container.textContent, /Brisanje nije uspjelo/);
    assert.equal(library.selected(), 'Prva');
    assertSameNode(document.activeElement, launcher);
  });
}

test('skraćen spisak bira prethodnu aktivnu stavku, a ostali meniji zadržavaju dosadašnji izbor', () => {
  const items = [{}, { disabled: true }, {}, { disabled: true }];
  assert.equal(keepMenuSelection(items, 2), 2);
  assert.equal(keepMenuSelection(items, 4), 2);
  assert.equal(keepMenuSelection(items, 1), 0);
  assert.equal(keepMenuSelection([{ disabled: true }, {}], 0), 1);
  assert.equal(keepMenuSelection([], 3), 0);
});
