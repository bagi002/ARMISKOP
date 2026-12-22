import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from './frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url)));
const Registry = load('pages/SimulationArmiesPage.jsx').default;
const Details = load('pages/SimulationArmyDetailsPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const states = [
  { id: 1, name: 'Republika', playerId: 1 },
  { id: 2, name: 'Kraljevina', playerId: 2 },
  { id: 3, name: 'Strana vlada u egzilu', playerId: 2, isExile: true },
  { id: 4, name: 'Vlastita vlada u egzilu', playerId: 1, isExile: true }
];
const players = [{ id: 1, name: 'Prvi' }, { id: 2, name: 'Drugi' }];
const summaries = states.map(({ id, name }) => ({
  id, name: `Vojska ${id}`, stateId: id, stateName: name, points: id * 100, activeSoldiers: id === 1 ? 120 : 0, formationSoldiers: 80
}));
const groups = Array.from({ length: 65 }, (_, position) => {
  const id = position + 10;
  return {
    id, name: id === 22 ? 'Prednja jedinica' : `Formacija ${id}`,
    type: id < 22 ? 'holding' : 'unit',
    parentGroupId: id === 10 ? null : id <= 22 ? id - 1 : 11,
    personnel: 150, points: 50
  };
});
const army = { ...summaries[0], defaultGroupId: 10, groups, weaponStacks: [], hasMap: true };

async function open(t, path, mode = 'single_player', armyRecord = army, armySummaries = summaries) {
  const fetch = globalThis.fetch;
  const record = { id: 7, name: 'Partija', states, players, mode, armies: armySummaries };
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  globalThis.fetch = async (url) => {
    const pathname = new URL(url).pathname;
    if (pathname.endsWith('/armies/2')) {
      return new Response(JSON.stringify({ message: 'Detalj može otvoriti vlasnik vojske.' }), { status: 403 });
    }
    if (pathname.endsWith('/armies/99')) {
      return new Response(JSON.stringify({ message: 'Vojska više ne postoji.' }), { status: 404 });
    }
    const data = pathname.endsWith('/simulations/7') ? record : pathname.endsWith('/armies/1') ? armyRecord
      : pathname.endsWith('/status') ? { players, proposals: [] } : [];
    return new Response(JSON.stringify({ data }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/armies', element: h(Registry) }),
    h(Route, { path: '/simulations/:simulationId/armies/:armyId', element: h(Details) }))), { path });
  t.after(async () => {
    try {
      await view.unmount();
    } finally {
      localStorage.removeItem('armiskop.multiplayer.seat.7');
      globalThis.fetch = fetch;
    }
  });
  return view;
}

test('registar pokazuje javne vojske i vlastiti egzil u SP i MP, uz razlog za tuđu vojsku', async (t) => {
  for (const mode of ['single_player', 'multiplayer']) {
    await t.test(mode, async (t) => {
      const view = await open(t, '/simulations/7/armies', mode);
      const { container } = view;
      const row = (id) => container.querySelector(`[data-army-row="${id}"]`);
      assert.match(row(1).textContent, /Aktivni sastav/);
      assert.match(row(2).textContent, /Rezervni sastav/);
      assert.equal(row(3), null);
      assert.match(row(4).textContent, /U egzilu/);
      await click(row(2));
      const selected = container.querySelector('.ks-army-register-selection');
      assert.match(selected.textContent, /Detalj vojske otvara njen vlasnik/);
      assertSameNode(findButton(selected, 'Otvori vojsku'), null);
      await click(row(2));
      assert.equal(view.location.pathname, '/simulations/7/armies');
      await click(findButton(container, 'Moje'));
      assert.equal(new URLSearchParams(view.location.search).get('mine'), '1');
      assert.equal(row(2), null);
    });
  }
});

test('GM zadržava pregled obje vojske u egzilu', async (t) => {
  const { container } = await open(t, '/simulations/7/armies', 'gm');
  assert.match(container.querySelector('[data-army-row="3"]').textContent, /U egzilu/);
  assert.match(container.querySelector('[data-army-row="4"]').textContent, /U egzilu/);
});

test('povratak iz detalja vraća opseg, pretragu, sortiranje i izabranu vojsku', async (t) => {
  const view = await open(t, '/simulations/7/armies?mine=1&q=Republika&sort=points&dir=asc');
  const { container } = view;
  const row = container.querySelector('[data-army-row="1"]');
  assert.ok(row);
  assertSameNode(container.querySelector('[data-army-row="4"]'), null);
  assert.equal(row.getAttribute('aria-current'), 'true');
  await click(findButton(container, 'Otvori vojsku'));
  assert.equal(view.location.pathname, '/simulations/7/armies/1');
  await click(findButton(container.querySelector('.army-crumbs'), 'Moje vojske'));
  const params = new URLSearchParams(view.location.search);
  assert.deepEqual(Object.fromEntries(params), { mine: '1', q: 'Republika', sort: 'points', dir: 'asc', army: '1' });
  assert.equal(container.querySelector('[data-army-row="1"]').getAttribute('aria-current'), 'true');
});

test('više vojski bez ?army= odmah bira prvu vojsku po sortiranju', async (t) => {
  const view = await open(t, '/simulations/7/armies', 'single_player');
  const { container } = view;
  const firstRow = container.querySelector('[data-army-row="4"]');
  const selection = container.querySelector('.ks-army-register-selection');
  assert.equal(firstRow.getAttribute('aria-current'), 'true');
  assert.match(selection.textContent, /Vojska 4/);
  assert.doesNotMatch(selection.textContent, /Izaberi vojsku iz registra/);
  assert.ok(findButton(selection, 'Otvori vojsku'));
});

test('jedna vojska otvara dosije, a povratak na registar (?list=1) ne vraća nazad u dosije', async (t) => {
  const single = [summaries[0]];
  const view = await open(t, '/simulations/7/armies?mine=1', 'single_player', army, single);
  assert.equal(view.location.pathname, '/simulations/7/armies/1');
  await click(findButton(view.container.querySelector('.army-crumbs'), 'Moje vojske'));
  assert.equal(view.location.pathname, '/simulations/7/armies');
  assert.equal(new URLSearchParams(view.location.search).get('list'), '1');
  assert.equal(view.container.querySelector('[data-army-row="1"]').getAttribute('aria-current'), 'true');
  assert.match(view.container.querySelector('.ks-army-register-selection').textContent, /Vojska 1/);
  assert.ok(findButton(view.container.querySelector('.ks-army-register-selection'), 'Otvori vojsku'));
});

test('bez ijedne vojske ostaju poruka i dugme za osnivanje', async (t) => {
  const view = await open(t, '/simulations/7/armies?mine=1', 'single_player', army, []);
  const { container } = view;
  assert.equal(view.location.pathname, '/simulations/7/armies');
  assert.match(container.textContent, /Nemaš nijednu vojsku/);
  assert.ok(findButton(container.querySelector('.ks-army-register'), 'Kreiraj vojsku'));
  assert.doesNotMatch(container.querySelector('.ks-army-register-selection').textContent, /Izaberi vojsku iz registra/);
  assertSameNode(container.querySelector('[data-army-row="1"]'), null);
});

test('duboki čvor se čuva kroz stablo i naoružanje uz staru adresu i kategoriju', async (t) => {
  const back = '/simulations/7/map?selection=unit-22&camera=2,3,1.4';
  const view = await open(t, `/simulations/7/armies/1?view=structure&layout=chart&node=22&cat=Artiljerija&from=${encodeURIComponent(back)}`);
  const { container } = view;
  const trail = () => container.querySelector('.ks-army-node-trail');
  const card = () => container.querySelector('[data-tree-row="22"]');
  assert.match(card().getAttribute('class'), /is-selected/);
  assert.match(container.querySelector('.ks-formation-selection').textContent, /PREDNJA JEDINICA/);
  assert.equal(decodeURI(findButton(container, 'Nazad na mapu').getAttribute('href')).replaceAll('%2C', ','), back);
  const tree = container.querySelector('.ks-tree-scroll');
  await click(findButton(container, 'Cijeli ekran'));
  assertSameNode(tree, container.querySelector('.ks-tree-scroll'));
  await click(findButton(container, 'Raspored'));
  assert.match(card().getAttribute('class'), /is-selected/);
  await click([...container.querySelector('.ks-bar-tabs').querySelectorAll('button')].find(({ textContent }) => textContent.startsWith('Naoružanje')));
  assert.match(trail().textContent, /FORMACIJA 10.*FORMACIJA 21.*PREDNJA JEDINICA/);
  assert.equal(new URLSearchParams(view.location.search).get('cat'), 'Artiljerija');
  await click(findButton(trail(), 'FORMACIJA 21'));
  assert.equal(new URLSearchParams(view.location.search).get('node'), '21');
});

test('nestala jedinica daje cijelu vojsku i čuva povratak na mapu', async (t) => {
  const { container } = await open(t, '/simulations/7/armies/1?view=weapons&node=99999');
  assert.match(container.querySelector('.ks-army-node-bar').textContent, /Tražena jedinica više nije dostupna/);
  assert.equal(container.querySelector('[aria-current="location"]').textContent, army.name);
});

test('stare adrese tuđe i nestale vojske imaju razlog i povratak bez komandi', async (t) => {
  for (const [armyId, reason] of [[2, /vlasnik vojske/], [99, /više ne postoji/]]) {
    await t.test(String(armyId), async (t) => {
      const { container } = await open(t, `/simulations/7/armies/${armyId}?view=structure`);
      assert.match(container.textContent, reason);
      assert.ok(findButton(container, 'Nazad na vojske'));
      assertSameNode(container.querySelector('.army-head'), null);
    });
  }
});

test('Pregled otvara kategoriju iz registra, a inventar nudi tehničke podatke i dosije reda', async (t) => {
  const record = { ...army, smallArmsCount: 12, totalWeaponCount: 12, weaponStacks: [
    { id: 40, groupId: 22, name: 'Testna puška', quantity: 12, category: 'small_arms', categoryLabel: 'Puške',
      attack: 4, defense: 3, health: 8, conditionPercent: 78 }
  ] };
  const back = '/simulations/7/armies?mine=1&army=1';
  const view = await open(t, '/simulations/7/armies/1?from=' + encodeURIComponent(back), 'single_player', record);
  const { container } = view;
  const brief = container.querySelector('.ks-army-brief');
  assert.match(brief.textContent, /Potrebna pažnja/);
  const rows = brief.querySelector('.ks-army-category-ledger').querySelector('tbody').querySelectorAll('tr');
  const category = rows[0].querySelector('th').textContent;
  await click(rows[0]);
  const params = new URLSearchParams(view.location.search);
  assert.equal(params.get('view'), 'weapons');
  assert.equal(params.get('cat'), category);
  assert.equal(params.get('from'), back);
  const inventory = container.querySelector('.ks-army-inventory-record');
  assert.match(inventory.querySelector('tbody').textContent, /Testna puška/);
  assert.doesNotMatch(inventory.querySelector('thead').textContent, /ATK/);
  assert.match(inventory.querySelector('thead').textContent, /Poeni \/ kom/);
  assert.match(inventory.querySelector('tbody').textContent, /2,93/);
  await click(findButton(inventory, 'Tehnički podaci'));
  assert.match(inventory.querySelector('thead').textContent, /ATK/);
  await click(findButton(inventory, 'ATK'));
  await click(findButton(inventory, 'Tehnički podaci'));
  assert.match(inventory.querySelector('[aria-sort="descending"]').textContent, /Ukupno poena/);
  await click(inventory.querySelector('tbody').querySelector('tr'));
  assert.match(globalThis.document.querySelector('[role="dialog"]').textContent, /Testna puška/);
});

test('odluka o popuni vodi direktno na formaciju izabrane jedinice', async (t) => {
  const unit = { ...army.groups.find(({ id }) => id === 22), fillRatio: .4,
    capacity: [{ category: 'small_arms', current: 4, maximum: 10 }] };
  const record = { ...army, groups: army.groups.map((group) => group.id === unit.id ? unit : group) };
  const view = await open(t, '/simulations/7/armies/1', 'multiplayer', record);
  await click(findButton(view.container, 'Popuni jedinicu'));
  const params = new URLSearchParams(view.location.search);
  assert.equal(params.get('node'), '22');
  assert.equal(params.get('formation'), '1');
  assert.ok(view.container.querySelector('.ks-army-inventory-formation').hasAttribute('open'));
});

// Issue #825 (REQ-SW-1336): Pregled zadržava sve cjeline ranijeg prikaza i pokazuje sve jedinice.
test('Pregled na jednom ekranu ima sve cjeline, a tabela jedinica sortira i otvara jedinicu', async (t) => {
  const view = await open(t, '/simulations/7/armies/1');
  const brief = view.container.querySelector('.ks-army-brief');
  for (const text of ['Borbeni poeni', 'Popunjenost jedinica', 'Ljudstvo', 'Naoružanje i manjak', 'Potrebna pažnja',
    'Spremnost i održavanje', 'Troškovi po potezu', 'Nabavke']) assert.ok(brief.textContent.includes(text), text);
  const units = brief.querySelector('.ks-army-units');
  assert.equal(units.querySelector('tbody').querySelectorAll('tr').length, groups.filter(({ type }) => type === 'unit').length);
  await click(findButton(units, 'Jedinica'));
  await click(units.querySelector('tbody').querySelector('tr'));
  const params = new URLSearchParams(view.location.search);
  assert.equal(params.get('view'), 'weapons');
  assert.ok(params.get('node'));
});
