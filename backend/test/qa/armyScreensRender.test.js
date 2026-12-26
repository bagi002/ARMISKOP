import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { assertLinkedTabs } from '../helpers/tabPanelAssertions.js';

// Vojske u varijanti Štab (REQ-SW-957): spisak, zaglavlje sa putanjom, Raspored sa izabranom jedinicom, Naoružanje i
// Nabavke se renderuju sa stvarnim podacima API-ja. Kontekst igrača je podrazumijevani GM; SP/MP putanje su u utilu.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-army-screens-')), 'armies.sqlite');

const { initializeDatabase, run } = await import('../../src/config/database.js');
const { default: app } = await import('../../src/app.js');
await initializeDatabase();
const server = app.listen(0);
const apiUrl = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());

const fromFrontend = (relative) => fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url));
const screenUi = loadFrontendModule(fromFrontend('utils/armyScreenUi.js'));
const ListView = loadFrontendModule(fromFrontend('components/SimulationArmiesView.jsx')).default;
const DetailView = loadFrontendModule(fromFrontend('components/SimulationArmyDetailsView.jsx')).default;

async function call(method, url, body) {
  const response = await fetch(`${apiUrl}${url}`, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await response.json();
  assert.ok(response.status < 300, JSON.stringify(json));
  return json.data;
}

async function seedArmy() {
  const simulation = await call('POST', '/simulations', { mapTemplateId: 'balkan-1950', mode: 'gm' });
  const owner = simulation.states.find((state) => state.isConfederation);
  await call('POST', `/simulations/${simulation.id}/armies`, { name: 'Prva armija', stateId: owner.id });
  const full = await call('GET', `/simulations/${simulation.id}`);
  const armyId = full.armies[0].id;
  await call('POST', `/simulations/${simulation.id}/armies/${armyId}/groups`, { parentGroupId: null, type: 'unit', name: 'Garda', nameIsAuto: false, unitType: 'infantry', personnel: 600 });
  let army = await call('GET', `/simulations/${simulation.id}/armies/${armyId}`);
  const garda = army.groups.find((group) => group.name === 'Garda');
  await run(`INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year, purchase_month)
    VALUES (?, ?, ?, 'M48 puška', 'small_arms', 3, 2, 10, 1000, 560, 1948, 1);`, [simulation.id, armyId, garda.id]);
  army = await call('GET', `/simulations/${simulation.id}/armies/${armyId}`);
  return { simulation: await call('GET', `/simulations/${simulation.id}`), army, garda };
}

const noop = () => {};
const HANDLERS = ['onOpenCreateGroup', 'onOpenTransfer', 'onOpenEditGroup', 'onOpenConvertGroup', 'onDeleteGroup', 'onDisbandUnit',
  'onOpenGroupArmyTransfer', 'onSetGroupFormation', 'onRefillNode', 'onUpgradeNode', 'onSetGroupPersonnel', 'onSetGroupElite',
  'onPullFromLessElite', 'onConsolidateWeapons', 'onSendToReserve', 'onOpenArmyTransfer', 'onOpenModernize', 'onOpenRetire',
  'onOpenAddWeapon', 'onMoveGroup', 'onDismissNotice', 'onCloseModals'];

function renderDetail(simulation, army, search) {
  const props = {
    army, simulation, simulationId: String(simulation.id), groupNameById: new Map(army.groups.map((group) => [group.id, group.name])),
    parentGroupOptions: [], groupModal: { isOpen: false, mode: 'create', targetGroup: null, initialDraft: {} }, isWeaponModalOpen: false,
    modernizationPresets: [], modalError: '', isSaving: false, notice: null,
    ...Object.fromEntries(HANDLERS.map((key) => [key, noop]))
  };
  return renderInRouter(React.createElement(DetailView, props), `/simulations/${simulation.id}/armies/${army.id}${search}`);
}

test('naslov i filter spiska: Moje vojske, Sve vojske i GM bez filtera', () => {
  assert.equal(screenUi.resolveArmyListHeading({ mineOnly: true, usesSeats: true }).title, 'Moje vojske');
  assert.equal(screenUi.resolveArmyListHeading({ mineOnly: false, usesSeats: true }).title, 'Sve vojske');
  assert.equal(screenUi.resolveArmyListHeading({}).title, 'Vojske');
  const tabs = screenUi.buildArmyFilterTabs([{ stateId: 1 }, { stateId: 2 }, { stateId: 1 }], (id) => id === 1);
  assert.deepEqual(tabs.map((tab) => [tab.key, tab.badge]), [['mine', '2'], ['all', '3']]);
});

test('putanja detalja i povratak na mapu', () => {
  assert.deepEqual(screenUi.resolveArmyCrumb('7', { usesSeats: true }), { label: 'Moje vojske', to: '/simulations/7/armies?mine=1' });
  assert.deepEqual(screenUi.resolveArmyCrumb('7', { usesSeats: false }), { label: 'Vojske', to: '/simulations/7/armies' });
  const from = new URLSearchParams({ from: '/simulations/7/map?selection=state-3&mapMode=nationalities' });
  assert.deepEqual(screenUi.resolveArmyMapLink(from, '7', true), { to: '/simulations/7/map?selection=state-3&mapMode=nationalities', label: 'Nazad na mapu' });
  assert.deepEqual(screenUi.resolveArmyMapLink(new URLSearchParams(), '7', true), { to: '/simulations/7/map', label: 'Otvori mapu' });
  assert.equal(screenUi.resolveArmyMapLink(new URLSearchParams({ from: '/simulations/8/map?selection=state-3' }), '7', false), null, 'tuđa adresa se ne prati');
});

test('spisak, Raspored sa izabranom jedinicom, Naoružanje i Nabavke se renderuju', async () => {
  const { simulation, army, garda } = await seedArmy();
  const list = renderInRouter(React.createElement(ListView, {
    simulation, armies: simulation.armies, isCreateModalOpen: false, isSaving: false, modalError: '',
    onArmyOpen: noop, onOpenCreate: noop, onCloseCreate: noop, onCreateSubmit: noop
  }), `/simulations/${simulation.id}/armies`);
  assert.match(list, /data-tour="page-armies"/);
  assert.match(list, /ui-main-panel/);
  assert.match(list, /Prva armija/);
  assert.doesNotMatch(list, /Prikaz vojski/, 'GM nema filter Moje/Sve');

  const structure = renderDetail(simulation, army, `?view=structure&node=${garda.id}`);
  assert.match(structure, /aria-label="Putanja"/);
  assert.match(structure, /href="\/simulations\/\d+\/armies">Vojske<\/a>/);
  assert.match(structure, /Izabrana jedinica/);
  assert.match(structure, /Naoružanje jedinice/);
  assert.equal((structure.match(/ui-main-panel/g) ?? []).length, 1, 'jedan glavni panel');
  assert.doesNotMatch(structure, /Balkan/, 'ime partije je u HUD-u');

  const weapons = renderDetail(simulation, army, `?view=weapons&node=${garda.id}`);
  assert.match(weapons, /M48 puška/);
  assert.equal((weapons.match(/ui-main-panel/g) ?? []).length, 1);

  const procurement = renderDetail(simulation, army, '?view=procurement');
  assert.match(procurement, /Nabavke vojske/);
  assert.match(procurement, /Završene i otkazane/);
  for (const html of [structure, weapons, procurement, renderDetail(simulation, army, ''), renderDetail(simulation, army, '?view=general')]) assertLinkedTabs(html);
});
