import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Issue #806 (REQ-SW-1326): kategorije bez vodoravnog skrola, karakteristike u registru i sortiranje po kolonama.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const MarketOffersDesk = load('components/procurement/MarketOffersDesk.jsx').default;
const { filterAndSortOffers, offerSortOptions } = load('utils/marketOffersUi.js');
const { nextOfferSortKey, offerTableSort, readOfferFilters } = load('utils/marketDeskUi.js');
const { formatWeaponStat } = load('utils/procurementUi.js');
const h = React.createElement;
const css = readFileSync(new URL('../../../frontend/src/styles/ks-market.css', import.meta.url), 'utf8');

const offer = (id, name, extra) => ({
  id, name, companyId: 10, companyName: 'Zavod', family: 'Model', category: 'small_arms', attack: 0.75, defense: 0.4, health: 1.2,
  combatPoints: 3, freeStock: 10, stockPrice: 200, price: 250, canProduce: true, maxOrderQuantity: 30, leadTimeTurns: 2, valueForMoney: 50, ...extra
});
const offers = [
  offer(1, 'Puška A', { attack: 0.75, valueForMoney: 90 }),
  offer(2, 'Puška B', { attack: 1.4, defense: 0.9, valueForMoney: 40 }),
  offer(3, 'Tenk T', { category: 'tanks', attack: 140, defense: 120, health: 300, combatPoints: 420, stockPrice: 90000, valueForMoney: 70 })
];

async function openDesk(t, search = '') {
  const view = await mount(h(MarketOffersDesk, { offers, companies: [{ id: 10, name: 'Zavod' }], timeline: { turn: 5 }, buyer: { id: 1, budget: 1e6 },
    armyReady: true, onRequest() {}, onStartTender() {} }), { path: `/simulations/9/market${search}` });
  t.after(() => view.unmount());
  return view;
}
const rowNames = (view) => view.container.querySelector('tbody').querySelectorAll('tr').map((row) => row.querySelector('strong').textContent);

test('male karakteristike pušaka ostaju vidljive, a velike se zaokružuju', () => {
  assert.equal(formatWeaponStat(0.75), '0,75');
  assert.equal(formatWeaponStat(1.2), '1,2');
  assert.equal(formatWeaponStat(140), '140');
  assert.equal(formatWeaponStat(12.6), '13');
});

test('kolona sortira isto polje kao izbor; drugi klik okreće smjer, a izbor dobija naziv za kolonu', () => {
  assert.deepEqual(offerTableSort('attack_desc'), { key: 'attack', direction: 'desc' });
  assert.equal(offerTableSort('value_desc'), null, 'vrijednost za novac nije kolona');
  assert.equal(nextOfferSortKey('value_desc', 'attack'), 'attack_desc');
  assert.equal(nextOfferSortKey('attack_desc', 'attack'), 'attack_asc');
  assert.equal(nextOfferSortKey('value_desc', 'price'), 'price_asc');
  assert.equal(readOfferFilters(new URLSearchParams('sort=defense_asc')).sortKey, 'defense_asc');
  assert.equal(readOfferFilters(new URLSearchParams('sort=nepoznato')).sortKey, 'value_desc');
  assert.equal(offerSortOptions('defense_asc').at(-1).label, 'Odbrana: od najmanjeg');
  assert.deepEqual(filterAndSortOffers(offers, { sortKey: 'attack_asc' }).map(({ id }) => id), [1, 2, 3]);
});

test('kategorije su prekidači bez skrola, a karakteristike i BP su kolone registra', async (t) => {
  const view = await openDesk(t);
  const categories = view.container.querySelector('.ks-market-categories');
  assert.ok(categories, 'filter kategorija');
  assertSameNode(view.container.querySelector('.market-category-chips'), null, 'nema stare trake sa ikonicama');
  assert.match(categories.textContent, /Sve 3.*Puške 2.*Tenkovi 1/);
  assert.equal(findButton(categories, 'PVO 0').hasAttribute('disabled'), true, 'kategorija bez ponuda je vidljiva, ali nedostupna');
  assert.doesNotMatch(css, /market-category-chips \{[^}]*nowrap/, 'nema vodoravnog skrola kategorija');

  const headers = view.container.querySelector('thead').querySelectorAll('th').map((cell) => cell.textContent);
  for (const label of ['Artikl', 'Dostupnost', 'Napad', 'Odbrana', 'Zdravlje', 'BP', 'Cijena / kom', 'Rok']) {
    assert.ok(headers.some((text) => text.startsWith(label)), `kolona ${label}`);
  }
  const rifle = view.container.querySelector('[data-offer-id="1"]');
  assert.match(rifle.textContent, /0,75.*0,4.*1,2/);
  assert.ok(rifle.querySelector('.ks-market-stat')?.querySelector('svg'), 'traka odnosa prema najjačem u kategoriji');
  for (const label of ['Kompanija', 'Sortiraj', 'Samo dostupno']) assert.match(view.container.querySelector('.ks-market-filters').textContent, new RegExp(label));
});

test('klik na zaglavlje Napad sortira registar i upisuje sortiranje u adresu', async (t) => {
  const view = await openDesk(t, '?category=small_arms');
  assert.deepEqual(rowNames(view), ['Puška A', 'Puška B'], 'podrazumijevano po vrijednosti za novac');
  const attack = view.container.querySelector('thead').querySelectorAll('th').find((cell) => cell.textContent.startsWith('Napad'));
  await click(attack.querySelector('button'));
  assert.equal(new URLSearchParams(view.location.search).get('sort'), 'attack_desc');
  assert.deepEqual(rowNames(view), ['Puška B', 'Puška A']);
  assert.equal(attack.getAttribute('aria-sort'), 'descending');
  await click(attack.querySelector('button'));
  assert.deepEqual(rowNames(view), ['Puška A', 'Puška B']);
  assert.ok(findButton(view.container, 'Poništi filtere'), 'izmijenjen filter se može poništiti');
});

test('izabrana ponuda pokazuje najveću količinu za narudžbu', async (t) => {
  const view = await openDesk(t, '?offer=1');
  const detail = view.container.querySelector('.ks-market-detail');
  assert.match(detail.textContent, /Najviše se može naručiti/);
  assert.match(detail.textContent, /30 kom/);
});
