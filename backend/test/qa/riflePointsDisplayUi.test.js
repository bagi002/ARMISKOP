import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';

// Issue #812 (REQ-SW-1328): puška vrijedi manje od jednog poena, pa prikaz ne smije zaokružiti poene na nulu.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Details = load('pages/SimulationArmyDetailsPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { formatWeaponStat } = load('utils/procurementUi.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const rifle = { attack: 0.75, defense: 0.4, health: 1.2 };
const unitPoints = resolveWeaponUnitPoints(rifle);
const quantity = 12;
const totalPoints = unitPoints * quantity;

const states = [{ id: 1, name: 'Republika', playerId: 1 }];
const players = [{ id: 1, name: 'Prvi' }];
const summaries = [{ id: 1, name: 'Vojska 1', stateId: 1, stateName: 'Republika', points: totalPoints, activeSoldiers: 120, formationSoldiers: 80 }];
const groups = [
  { id: 10, name: 'Štab', type: 'holding', parentGroupId: null, personnel: 0, points: totalPoints },
  { id: 22, name: 'Prednja jedinica', type: 'unit', parentGroupId: 10, personnel: 150, points: totalPoints,
    smallArmsCount: quantity, totalWeaponCount: quantity, categoryPoints: { small_arms: totalPoints } }
];
const army = {
  ...summaries[0], defaultGroupId: 10, groups, hasMap: true, points: totalPoints,
  smallArmsCount: quantity, totalWeaponCount: quantity, categoryPoints: { small_arms: totalPoints },
  weaponStacks: [{
    id: 40, groupId: 22, name: 'Puška M', quantity, category: 'small_arms', categoryLabel: 'Puške',
    ...rifle, unitPoints, totalPoints, conditionPercent: 90
  }]
};

async function open(t) {
  const fetch = globalThis.fetch;
  const record = { id: 7, name: 'Partija', states, players, mode: 'single_player', armies: summaries };
  globalThis.fetch = async (url) => {
    const pathname = new URL(url).pathname;
    const data = pathname.endsWith('/simulations/7') ? record : pathname.endsWith('/armies/1') ? army
      : pathname.endsWith('/status') ? { players, proposals: [] } : [];
    return new Response(JSON.stringify({ data }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/armies/:armyId', element: h(Details) }))),
  { path: '/simulations/7/armies/1?view=weapons&node=22&cat=Puške' });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = fetch;
  });
  return view;
}

test('puška pokazuje poene sa decimalama, a ne nulu', async (t) => {
  assert.ok(unitPoints > 0 && unitPoints < 1);
  assert.equal(formatWeaponStat(unitPoints), '0,48');
  assert.equal(formatWeaponStat(totalPoints), '5,72');
  assert.equal(formatWeaponStat(0), '0');

  const view = await open(t);
  const inventory = view.container.querySelector('.ks-army-inventory-record');
  // Tabela naoružanja; iznad nje je tabela kategorija (REQ-SW-1435).
  const weapons = () => inventory.querySelector('.ks-inventory-rows');
  assert.match(inventory.textContent, /Puška M/);
  assert.match(weapons().querySelector('tbody').textContent, /5,72/);
  assert.doesNotMatch(weapons().querySelector('tbody').textContent, /Ukupno poena\s*0\b/);

  await click(findButton(inventory, 'Tehnički podaci'));
  const headers = weapons().querySelector('thead').textContent;
  assert.match(headers, /Poeni \/ kom/);
  assert.match(weapons().querySelector('tbody').textContent, /0,75/);
  assert.match(weapons().querySelector('tbody').textContent, /0,4/);
  assert.match(weapons().querySelector('tbody').textContent, /0,48/);

  await click(weapons().querySelector('tbody').querySelector('tr'));
  const drawer = globalThis.document.querySelector('[role="dialog"]');
  assert.match(drawer.textContent, /0,48/);
  assert.match(drawer.textContent, /5,72/);
  assert.match(drawer.textContent, /0,75/);
});
