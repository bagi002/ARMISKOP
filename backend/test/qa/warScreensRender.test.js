import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildWarScenario, createStandardBattle, getWarDetailRecord, removeTemporaryDatabase, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Ratovi, bitke i pregovori u varijanti Štab (REQ-SW-958): spisak sa filterima, detalj rata sa putanjom i
// povratkom na mapu, tab Bitke koji nosi ?from=, ponuda mira sa rokom i statusom kao tekstom. Kontekst je GM.
const { listWarRecords } = await import('../../src/services/simulationWarService.js');
const fromFrontend = (relative) => fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url));
const screenUi = loadFrontendModule(fromFrontend('utils/warScreenUi.js'));
const negotiationUi = loadFrontendModule(fromFrontend('utils/peaceNegotiationUi.js'));
const WarsView = loadFrontendModule(fromFrontend('components/SimulationWarsView.jsx')).default;
const WarDetailView = loadFrontendModule(fromFrontend('components/SimulationWarDetailView.jsx')).default;
const NegotiationPanel = loadFrontendModule(fromFrontend('components/PeaceNegotiationPanel.jsx')).default;
const { filterAndSortWars } = loadFrontendModule(fromFrontend('utils/simulationWarsUi.js'));
test.after(removeTemporaryDatabase);

const noop = () => {};
const MAP_FROM = `from=${encodeURIComponent('/simulations/1/map?selection=state-2&mapMode=states')}`;

async function seed() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  return { scenario, detail: await getWarDetailRecord(scenario.simulationId, scenario.warId), list: await listWarRecords(scenario.simulationId) };
}

function renderList(snapshot, { activeTab = 'active', searchTerm = '', mineOnly = false } = {}) {
  const controls = { activeTab, searchTerm, sortKey: 'start', sortDirection: 'desc', mineOnly, usesSeats: false };
  const actions = { openCreate: noop, closeCreate: noop, createWar: noop, setActiveTab: noop, setMineOnly: noop, setSearchTerm: noop, setSort: noop };
  const visibleWars = filterAndSortWars(snapshot.wars, controls);
  return renderInRouter(React.createElement(WarsView, { snapshot, visibleWars, controls, actions, modal: { isOpen: false, isSaving: false, error: '' } }),
    `/simulations/${snapshot.simulation.id}/wars`);
}

function renderDetail(detail, activeTab, search = '') {
  const actions = { openModal: noop, closeModal: noop, setActiveTab: noop, reload: noop, mediateUprising: noop };
  return renderInRouter(React.createElement(WarDetailView, { detail, activeTab, modal: { name: null, error: '' }, isSaving: false, actions, negotiations: null }),
    `/simulations/${detail.simulation.id}/wars/${detail.war.id}${search}`);
}

test('naslov, prazan filter, status rata i povratak na mapu kao tekst', () => {
  assert.equal(screenUi.resolveWarListHeading({ mineOnly: true }).title, 'Moji ratovi');
  assert.equal(screenUi.resolveWarListHeading({}).title, 'Ratovi i bitke');
  assert.match(screenUi.describeEmptyWarList({ activeTab: 'peace' }).message, /Ponudi mir/);
  assert.match(screenUi.describeEmptyWarList({ activeTab: 'active', searchTerm: 'x' }).message, /pretrazi/);
  assert.equal(screenUi.describeEmptyWarList({ activeTab: 'completed' }).title, 'Nema završenih ratova');
  assert.deepEqual(screenUi.describeWarStatus({ status: 'active' }), { label: 'Aktivan', tone: 'red', hint: null });
  assert.match(screenUi.describeWarStatus({ status: 'active', activeCeasefire: { ceasefireUntilYear: 1951, ceasefireUntilMonth: 6, name: 'Primirje' } }).label, /^Primirje do /);
  assert.deepEqual(screenUi.describeWarStatus({ status: 'completed', completionReasonLabel: 'Mirovni sporazum' }), { label: 'Završen', tone: 'neutral', hint: 'Mirovni sporazum' });
  assert.equal(screenUi.describeBattleStatus({ status: 'active' }).label, 'U toku');
  const params = new URLSearchParams(MAP_FROM);
  assert.deepEqual(screenUi.resolveWarMapLink(params, 1), { to: '/simulations/1/map?selection=state-2&mapMode=states', label: 'Nazad na mapu' });
  assert.deepEqual(screenUi.resolveWarMapLink(new URLSearchParams(), 1), { to: '/simulations/1/map', label: 'Otvori mapu' });
  assert.equal(screenUi.carryMapReturn('/simulations/1/wars/3', new URLSearchParams()), '/simulations/1/wars/3');
  assert.equal(screenUi.carryMapReturn('/simulations/1/wars/3?tab=negotiations', params), `/simulations/1/wars/3?tab=negotiations&${MAP_FROM}`);
  const crumbs = screenUi.buildWarCrumbs(1, { id: 3, name: 'Rat' }, { name: 'Bitka' }, params);
  assert.deepEqual(crumbs.map((crumb) => [crumb.label, crumb.to]), [['Ratovi i bitke', '/simulations/1/wars'], ['Rat', `/simulations/1/wars/3?${MAP_FROM}`], ['Bitka', null]]);
  assert.equal(negotiationUi.describeRoundDeadline({ roundNumber: 2 }), 'Runda 2 od 6');
  assert.equal(negotiationUi.describeRoundDeadline({ roundNumber: 6 }), 'Runda 6 od 6 · posljednja');
});

test('spisak ratova: naslov bez imena partije, filter statusa sa brojem, glavni panel i prazan filter', async () => {
  const { list } = await seed();
  const html = renderList(list);
  assert.match(html, /<h1 class="ui-title">Ratovi i bitke<\/h1>/);
  assert.match(html, /aria-label="Status rata"/);
  assert.match(html, /Aktivni<span class="ui-chip tone-gold">1<\/span>/);
  assert.match(html, /ui-main-panel war-list-panel/);
  assert.match(html, /<span class="ui-chip tone-red war-status-badge">Aktivan<\/span>/);
  assert.match(html, /href="\/simulations\/\d+\/wars\/\d+">Otvori rat/);
  assert.doesNotMatch(html, new RegExp(`${list.simulation.name} · Ratna soba`), 'ime partije je u HUD-u');
  const empty = renderList(list, { activeTab: 'completed' });
  assert.match(empty, /Nema završenih ratova/);
});

test('detalj rata: putanja, strane, status uz boju, činjenice u jednom redu i bitke koje nose ?from=', async () => {
  const { detail } = await seed();
  const from = `from=${encodeURIComponent(`/simulations/${detail.simulation.id}/map?selection=state-2&mapMode=states`)}`;
  const html = renderDetail(detail, 'overview', `?${from}`);
  assert.match(html, /aria-label="Putanja"/);
  assert.match(html, /href="\/simulations\/\d+\/wars">Ratovi i bitke<\/a>/);
  assert.match(html, /<h1 class="ui-title">Granicni rat<\/h1>/);
  assert.match(html, /Nazad na mapu/);
  assert.match(html, /war-head-facts/);
  for (const text of ['Početak', 'Trajanje', 'Vodi', 'Bitke', 'Gubici · Savez Sever', 'Teritorija: Savez Sever']) assert.match(html, new RegExp(text), text);
  assert.match(html, /ui-main-panel war-command-panel/);
  assert.doesNotMatch(html, /dossier-head|ui-stat-tile/, 'bez starog dosijea i drugog reda pločica');
  const battles = renderDetail(detail, 'battles', `?${from}`);
  assert.match(battles, new RegExp(`wars/${detail.war.id}/battles/\\d+\\?from=`));
  const plain = renderDetail(detail, 'battles');
  assert.match(plain, /Otvori mapu/);
});

test('pregovori: ponuda koja čeka moj odgovor ima status, rok i radnje kao tekst', () => {
  const round = { id: 1, roundNumber: 1, senderStateName: 'Alfa', status: 'pending', note: null, requiredPlayerIds: [1], approvedPlayerIds: [], requiredAiStates: [],
    body: { name: 'Primirje', scope: 'ceasefire', ceasefireDurationMonths: 6, territorialPrinciple: 'status_quo_ante', clauses: [] } };
  const offer = { id: 4, status: 'open', rounds: [round], actions: { awaitingMe: true, canAccept: true, canCounter: true, canReject: true } };
  const html = renderInRouter(React.createElement(NegotiationPanel, { negotiations: [offer], error: '', participants: [], players: [{ id: 1, name: 'Ana' }],
    busyId: null, onAction: noop, onCounter: noop }));
  for (const text of ['Čeka tvoj odgovor', 'U toku', 'Runda 1 od 6', 'vraćanje okupiranog', 'Čeka odgovor: Ana', 'Prihvati', 'Kontra-ponuda', 'Odbij']) {
    assert.match(html, new RegExp(text), text);
  }
  const failed = renderInRouter(React.createElement(NegotiationPanel, { negotiations: [], error: 'Server ne odgovara.', participants: [], players: [],
    busyId: null, onAction: noop, onCounter: noop, onRetry: noop }));
  assert.match(failed, /Pregovori nisu dostupni/);
  assert.match(failed, /Pokušaj ponovo/);
});

