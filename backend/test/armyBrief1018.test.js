import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from './frontendDomHarness.js';

// Issue #1018 (REQ-SW-1421): Pregled vojske odgovara na tri pitanja, a ostalo je na drugim karticama.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url)));
const { buildArmyStrength, buildSupplyBrief } = load('utils/armyBriefUi.js');
const { buildBranchBalance, buildCategorySummary } = load('utils/armyPageViewsUi.js');
const { buildUnitShortage } = load('utils/armyUnitShortageUi.js');
const ArmyOverviewDesk = load('components/army/ArmyOverviewDesk.jsx').default;
const h = React.createElement;

const unit = (id, unitType, personnel, extra = {}) => ({ id, type: 'unit', name: `Jedinica ${id}`, unitType, personnel, parentGroupId: null, ...extra });
const need = (category, current, maximum) => ({ category, current, maximum, missing: Math.max(0, maximum - current), excess: 0 });
const RESERVE = { id: 1, type: 'unit', name: 'Rezerva', isDefault: true, personnel: 0, zone: 'reserve', tankCount: 3, airplaneCount: 0 };
const groups = [
  RESERVE, { id: 2, type: 'holding', name: 'Brigada', personnel: 0 },
  unit(3, 'infantry', 600, { capacity: [need('small_arms', 600, 600), need('tanks', 0, 2)] }),
  unit(4, 'infantry', 500, { zone: 'formation', capacity: [need('small_arms', 500, 500)] }),
  unit(5, 'aviation', 300, { zone: 'formation', zonePhase: 'entering', capacity: [need('aircraft', 3, 15)] }),
  unit(6, null, 80)
];
const army = { id: 1, groups, stateColor: '#c8553d', soldiers: 1400, points: 900, rawPoints: 1000, weaponStacks: [], turnCosts: { salary: 10, upkeep: 20, installments: 5 } };
const incoming = { airplaneCount: 2 };

async function openBrief(t, record, props = {}) {
  const calls = [];
  const shortage = buildUnitShortage(record, incoming);
  const view = await mount(h(ArmyOverviewDesk, {
    army: record, simulation: { currentYear: 1950 }, shortage, branchBalance: buildBranchBalance(buildCategorySummary(record, incoming)), isSaving: false,
    onOpenView: (...args) => calls.push(['view', ...args]), onOpenCategory: (label) => calls.push(['category', label]), onRefill: () => calls.push(['refill']),
    onModernize: () => {}, onRetire: () => {}, resolveOrderLink: (category) => `/market?category=${category}`, ...props
  }));
  t.after(() => view.unmount());
  return { view, calls, panel: (name) => view.container.querySelector(`.ks-brief-${name}`) };
}

test('aktivni i rezervni sastav zajedno daju ukupno ljudstvo i broj jedinica', () => {
  const { units, personnel, active, reserve, types } = buildArmyStrength(groups);
  assert.deepEqual([units, personnel], [4, 1480]);
  assert.deepEqual([active.personnel + reserve.personnel, active.units + reserve.units], [personnel, units]);
  assert.deepEqual([reserve.units, reserve.changing], [2, 1]);
  assert.deepEqual(types.map(({ key, units: count, reserveUnits }) => [key, count, reserveUnits]), [['infantry', 2, 1], ['aviation', 1, 1], ['mixed', 1, 0]]);
  assert.equal(types.reduce((sum, row) => sum + row.personnel, 0), personnel);
});

test('stvarno fali je isti broj kao u Naoružanju, a kategorije bez manjka su odvojene', () => {
  const shortage = buildUnitShortage(army, incoming);
  const brief = buildSupplyBrief(groups, shortage);
  assert.deepEqual(brief.short.map(({ value, current, maximum, toBuy, action }) => [value, current, maximum, toBuy, action]),
    [['aircraft', 3, 15, 10, 'order'], ['tanks', 0, 2, 0, 'refill']]);
  for (const row of brief.short) assert.equal(row.toBuy, shortage.find(({ value }) => value === row.value).toBuy);
  assert.deepEqual(brief.full.map(({ value, current }) => [value, current]), [['small_arms', 1100]]);
  assert.equal(brief.needsHeadRefill, false, 'popunu već nudi red tenkova');
});

test('popuna iz Rezerve ostaje dostupna i kad svaki red traži narudžbu', () => {
  const row = { value: 'tanks', missing: 5, fromReserve: 2, arriving: 0, toBuy: 3 };
  const brief = buildSupplyBrief([], [row]);
  assert.equal(brief.short[0].action, 'order');
  assert.equal(brief.needsHeadRefill, true);
});

test('Pregled pokazuje tri cjeline, svaki manjak ima jednu radnju, a trošak otvara razradu', async (t) => {
  const { view, calls, panel } = await openBrief(t, army);
  assert.match(panel('strength').textContent, /Ljudstvo1\.480.*Jedinice4.*Aktivni sastav680.*Rezervni sastav800/);
  const rows = [...panel('shortage').querySelector('tbody').querySelectorAll('tr')];
  for (const row of rows) assert.equal(row.querySelector('.ks-brief-action').querySelectorAll('button, a').length, 1);
  assert.equal(findButton(rows[0], 'Naruči 10 aviona').getAttribute('href'), '/market?category=aircraft');
  await click(findButton(rows[1], 'Popuni iz Rezerve'));
  await click(findButton(panel('shortage'), 'Avioni'));
  await click(findButton(panel('strength'), 'Sve jedinice'));
  assert.deepEqual(calls, [['refill'], ['category', 'Avioni'], ['view', 'structure', { layout: 'list' }]]);
  await click(findButton(panel('value'), 'Trošak po potezu'));
  const dialog = globalThis.document.querySelector('[role="dialog"]').textContent;
  for (const text of ['Plate vojnika', 'Održavanje naoružanja', 'Rate ugovora', 'Spremnost i održavanje', 'Rezervni sastav']) assert.ok(dialog.includes(text), text);
  assert.ok(view.container.querySelector('.army-attention'), 'jedinica ispod 70% popune traži odluku');
});

test('prazna vojska kaže šta dalje, bez tabela i praznih upozorenja', async (t) => {
  const { view, panel } = await openBrief(t, { ...army, groups: [RESERVE], points: 0, rawPoints: 0 });
  assert.match(panel('strength').textContent, /još nema jedinica/);
  assert.match(panel('shortage').textContent, /Nema jedinica koje traže naoružanje/);
  assert.equal(view.container.querySelectorAll('table').length, 0);
  assertSameNode(view.container.querySelector('.army-attention'), null);
});
