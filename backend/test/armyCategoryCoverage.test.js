import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount } from './frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url)));
const { buildCategorySummary } = load('utils/armyPageViewsUi.js');
const { groupStacksByCategory } = load('utils/armyWeaponTreeUi.js');
const ArmyPurchaseOfferRow = load('components/ArmyPurchaseOfferRow.jsx').default;
const h = React.createElement;

// Issue #827 (REQ-SW-1334): puške nose poene i kad se natpis sa servera razlikuje od natpisa na stranici.
test('kategorija se prepoznaje po ključu, pa puške imaju poene, udio i tip', () => {
  const stacks = [
    { id: 1, name: 'FAL', category: 'small_arms', categoryLabel: 'Puske', quantity: 1000, unitPoints: 0.27, totalPoints: 270 },
    { id: 2, name: 'T-34', category: 'tanks', categoryLabel: 'Tenkovi', quantity: 1, unitPoints: 30, totalPoints: 30 }
  ];
  const rifles = buildCategorySummary({ smallArmsCount: 1000, weaponStacks: stacks }).find(({ value }) => value === 'small_arms');
  assert.equal(rifles.points, 270);
  assert.equal(rifles.share, 90);
  assert.equal(rifles.typeCount, 1);
  assert.deepEqual(groupStacksByCategory(stacks).map(([label]) => label), ['Puške', 'Tenkovi']);
});

test('red ponude u nabavci pokazuje poene puške sa decimalama, ne 0', async (t) => {
  const weapon = { id: 1, name: 'FAL', companyName: 'Orion', attack: 0.41, defense: 0.28, health: 0.64, price: 100, freeStock: 5 };
  const view = await mount(h(ArmyPurchaseOfferRow, { weapon, timeline: { turn: 1, year: 1948, month: 1 }, onSelect: () => {} }));
  t.after(() => view.unmount());
  assert.match(view.container.querySelector('.army-purchase-row-points').textContent, /^0,28/);
  assert.match(view.container.querySelector('.army-purchase-row-stats').textContent, /0,41.*0,28.*0,64/);
});
