import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildOtherStates, buildTaskGroups, countAwaiting, limitTaskRows } from '../../frontend/src/utils/headquartersTasksUi.js';
import { OPEN_DISPATCH_EVENT, requestOpenDecision } from '../../frontend/src/utils/dispatchUi.js';
import { OPEN_INBOUND_MAIL_EVENT, requestOpenInboundMail } from '../../frontend/src/utils/inboundMailUi.js';
import { fitHeadquartersMap, layoutHeadquartersCities } from '../../frontend/src/utils/headquartersMapUi.js';
import { buildStateMiniMap } from '../../frontend/src/utils/stateMiniMapUi.js';
import { createTimedRecordCache } from '../../frontend/src/utils/timedRecordCache.js';
import { resolveTutorialSteps } from '../../frontend/src/tutorial/tutorialSteps.js';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';

// REQ-SW-954 (Issue #473): Srediste oko drzave igraca i odluka za potez.
const SRC = new URL('../../frontend/src/', import.meta.url);
const load = (name) => loadFrontendModule(fileURLToPath(new URL(name, SRC))).default;
const source = (name) => readFileSync(new URL(name, SRC), 'utf8');
const render = (type, props) => renderInRouter(React.createElement(type, props), '/simulations/7');

const JUG = { id: 5, name: 'Jugoslavija' };
const SRB = { id: 6, name: 'Srbija' };
const war = (id, name, state, extra = {}) => ({ id, name, participants: [{ stateId: state.id, stateName: state.name, status: 'active' }, { stateId: 9, stateName: 'Bugarska', status: 'active' }], ...extra });
const SUMMARY = {
  counts: { pendingDecisions: 2, proposalsAwaiting: 1, incomingOffers: 1, peaceOffers: 1 },
  decisions: [
    { id: 11, stateId: 5, stateName: 'Jugoslavija', summary: 'Novi ministar', expiresTurn: 9 },
    { id: 12, stateId: 6, stateName: 'Srbija', summary: 'Kredit', expiresTurn: 8 }
  ],
  incomingMail: [{ id: 'offer-3', title: 'Trgovinski sporazum', fromName: 'Mađarska', toStateId: 6, toName: 'Srbija', deadlineTurn: 10 }],
  wars: [{ id: 21, name: 'Granični rat' }, { id: 22, name: 'Drugi rat' }],
  warRecords: [war(21, 'Granični rat', JUG, { activeBattleCount: 2, peaceAwaitingPlayerIds: [1] }), war(22, 'Drugi rat', SRB, { peaceAwaitingPlayerIds: [2] }), war(23, 'Tuđi rat', { id: 8, name: 'X' })]
};
const PROPOSALS = [{ id: 4, summary: 'Transfer budžeta', proposerPlayerId: 2 }];
const build = (summary = SUMMARY, proposals = PROPOSALS) => buildTaskGroups({
  summary, proposals, players: [{ id: 2, name: 'Marko' }], ownedIds: [5, 6], playerId: 1, simulationId: 7
});

test('red zadataka: svaka vrsta ima broj, državu, rok i direktan put', () => {
  const groups = Object.fromEntries(build().map((group) => [group.key, group]));
  assert.deepEqual(Object.keys(groups), ['decisions', 'proposals', 'offers', 'peace', 'wars']);
  assert.deepEqual(groups.decisions.items.map((item) => [item.title, item.states[0].name, item.meta, item.action.id]),
    [['Kredit', 'Srbija', 'rok: potez 8', 12], ['Novi ministar', 'Jugoslavija', 'rok: potez 9', 11]]);
  assert.deepEqual([groups.proposals.items[0].meta, groups.proposals.items[0].action.type], ['predlaže Marko', 'inbox']);
  assert.deepEqual([groups.offers.items[0].title, groups.offers.items[0].action], ['Trgovinski sporazum · Mađarska', { type: 'inbound-mail', id: 'offer-3' }]);
  assert.deepEqual(groups.peace.items.map((item) => item.to), ['/simulations/7/wars/21?tab=negotiations'], 'pregovor koji čeka drugog igrača nije moj');
  assert.equal(groups.peace.to, '/simulations/7/wars?tab=peace');
  assert.deepEqual(groups.wars.items.map((item) => [item.to, item.states.map((state) => state.name), item.meta]),
    [['/simulations/7/wars/21', ['Jugoslavija'], 'bitaka u toku: 2'], ['/simulations/7/wars/22', ['Srbija'], null]]);
  assert.equal(countAwaiting(build()), 5, 'rat se ne broji u ono što čeka odgovor');
});

test('bez spiskova ostaju brojevi i zajednički put, a bez sažetka nema tvrdnje da ništa ne čeka', () => {
  const groups = build({ ...SUMMARY, decisions: null, warRecords: null }, null);
  assert.deepEqual(groups.map((group) => [group.key, group.count, group.items.length]), [['decisions', 2, 0], ['proposals', 1, 0], ['offers', 1, 1], ['peace', 1, 0], ['wars', 2, 2]]);
  assert.equal(limitTaskRows(groups)[0].hiddenCount, 0);
  assert.deepEqual(build(null), []);
  assert.deepEqual(build({ counts: {}, wars: [] }, []), []);
});

test('kraći spisak prvo pokazuje po jednu stavku svake države, a skrivene države navodi po imenu', () => {
  const item = (id, state) => ({ id, states: [state] });
  const groups = [{ key: 'decisions', count: 5, items: [item(1, JUG), item(2, JUG), item(3, JUG), item(4, SRB), item(5, SRB)] }, { key: 'wars', count: 1, items: [item(9, SRB)] }];
  const [decisions, wars] = limitTaskRows(groups, 3);
  assert.deepEqual(decisions.items.map((entry) => entry.id), [1, 4]);
  assert.deepEqual([decisions.hiddenCount, decisions.hiddenStates, wars.items.length], [3, ['Jugoslavija', 'Srbija'], 1]);
  assert.equal(limitTaskRows(groups)[0].hiddenCount, 0, 'kad ima mjesta vidi se sve');
});

test('ostale države igrača su linkovi sa brojem stavki koje ih čekaju', () => {
  const others = buildOtherStates({ ownedStates: [JUG, SRB], activeState: JUG, groups: build(), states: [{ id: 6, color: '#123456' }], simulationId: 7 });
  assert.deepEqual(others, [{ id: 6, name: 'Srbija', color: '#123456', waiting: 2, to: '/simulations/7/states/6' }]);
});

test('red otvara tačnu odluku ili ponudu', () => {
  const target = new EventTarget();
  const previous = globalThis.dispatchEvent;
  globalThis.dispatchEvent = (event) => target.dispatchEvent(event);
  const seen = [];
  target.addEventListener(OPEN_DISPATCH_EVENT, (event) => seen.push(event.detail.decisionId));
  target.addEventListener(OPEN_INBOUND_MAIL_EVENT, (event) => seen.push(event.detail.itemId));
  try {
    requestOpenDecision(12);
    requestOpenInboundMail('offer-3');
    requestOpenInboundMail();
  } finally {
    globalThis.dispatchEvent = previous;
  }
  assert.deepEqual(seen, [12, 'offer-3', null]);
});

test('učitavanje, greška, prazan red i igrač bez države su različita stanja', () => {
  const TaskQueue = load('components/headquarters/TaskQueue.jsx');
  const view = (props) => render(TaskQueue, { groups: [], isLoading: false, error: '', onRetry() {}, onOpenInbox() {}, ...props });
  const loading = view({ isLoading: true });
  assert.match(loading, /Učitavanje odluka i ponuda/);
  assert.doesNotMatch(loading, /Ništa ne čeka/);
  const failed = view({ error: 'Veza je prekinuta.' });
  assert.match(failed, /role="alert"[\s\S]*Veza je prekinuta[\s\S]*Pokušaj ponovo/);
  assert.doesNotMatch(failed, /Ništa ne čeka/);
  assert.match(view({ summary: {} }), /Ništa ne čeka/);
  assert.match(view({ summary: {}, hasStates: false }), /Bez države/);
  const stale = view({ summary: SUMMARY, groups: build(), error: 'Osvježavanje nije uspjelo.' });
  assert.match(stale, /is-compact[\s\S]*Novi ministar/, 'greška osvježavanja ne sklanja zadatke');
  const onlyWar = view({ summary: {}, groups: build({ counts: {}, wars: SUMMARY.wars }, []) });
  assert.match(onlyWar, /Ništa ne čeka[\s\S]*Granični rat/);
});

test('redovi prikazuju državu samo igraču sa više država i čuvaju cilj tutorijala', () => {
  const TaskQueue = load('components/headquarters/TaskQueue.jsx');
  const props = { summary: SUMMARY, groups: build(), error: '', onOpenInbox() {} };
  const many = render(TaskQueue, { ...props, showState: true });
  assert.match(many, /data-tour="hq-my-state"/);
  assert.match(many, /hq-task-state"[^>]*>Srbija</);
  assert.match(many, /href="\/simulations\/7\/wars\/21\?tab=negotiations"/);
  assert.doesNotMatch(render(TaskQueue, props), /hq-task-state/);
});

test('vijesti: datum i potez izdanja, put na hroniku i kad učitavanje ne uspije', () => {
  const Feed = load('components/headquarters/DispatchFeed.jsx');
  const view = (chronicle) => render(Feed, { simulationId: 7, chronicle: { isLoading: false, error: '', reload() {}, ...chronicle } });
  const ready = view({ edition: { turnNumber: 3, month: 10, year: 1960, lead: { key: 'a', category: 'war', title: 'Bitka kod Niša' } } });
  assert.match(ready, /Oktobar 1960 · potez 3[\s\S]*href="\/simulations\/7\/chronicle\?turn=3"[\s\S]*Bitka kod Niša/);
  assert.match(view({ edition: null }), /Još nema vijesti/);
  const failed = view({ edition: undefined, error: 'Hronika nije dostupna.' });
  assert.match(failed, /Otvori hroniku[\s\S]*Vijesti nisu učitane/);
  assert.doesNotMatch(failed, /Još nema vijesti/);
});

const MAP = { cols: 4, rows: 1, landCells: [0, 1, 2, 3], holders: [5, 5, 9, 9], officials: [5, 5, 9, 9], anchors: {} };
const RECORD = {
  map: MAP, states: [{ id: 5, name: 'Jugoslavija', color: '#111111' }, { id: 9, name: 'Bugarska', color: '#222222' }], battles: [],
  cities: [{ id: 1, name: 'Beograd', stateId: 5, cell: 0, isCapital: true }, { id: 2, name: 'Niš', stateId: 5, cell: 1 }, { id: 3, name: 'Sofija', stateId: 9, cell: 3, isCapital: true }],
  fog: { visibleCells: [0, 1, 2] }
};

test('karta: moja država sa maglom rata, cijela mapa bez države i prazno bez mape', () => {
  const mine = buildStateMiniMap(RECORD, { id: 5 }, { wholeMap: true });
  assert.deepEqual([mine.cellCount, mine.cities.map((city) => city.name)], [2, ['Beograd', 'Niš']]);
  assert.ok(mine.fog, 'magla iz zapisa se crta');
  const whole = buildStateMiniMap({ ...RECORD, fog: null }, null, { wholeMap: true });
  assert.deepEqual([whole.cellCount, whole.fog, whole.cities.map((city) => city.name)], [0, null, ['Beograd', 'Sofija']]);
  assert.ok(whole.viewBox.width > mine.viewBox.width);
  assert.equal(buildStateMiniMap(RECORD, { id: 77 }), null, 'Pregled države i dalje nema kartu bez teritorije');
  const Preview = load('components/headquarters/MapPreview.jsx');
  const view = (preview, state) => render(Preview, { simulationId: 7, state, preview: { isLoading: false, error: '', reload() {}, ...preview } });
  assert.match(view({ record: RECORD }, { id: 5, name: 'Jugoslavija', territoryKm2: 200 }), /href="\/simulations\/7\/map"[\s\S]*Karta države Jugoslavija[\s\S]*magla rata/);
  assert.match(view({ record: { map: null } }), /Partija nema mapu/);
  assert.match(view({ record: null, error: 'Nema veze.' }), /Otvori mapu[\s\S]*Karta nije učitana/);
  assert.match(view({ record: null, isLoading: true }), /Učitavanje karte/);
});

test('zapis karte važi za istu partiju, sjedište i potez, i to najviše zadato vrijeme', () => {
  let clock = 0;
  const cache = createTimedRecordCache(60, () => clock);
  cache.write('7:1:3', RECORD);
  assert.equal(cache.isFresh('7:1:3'), true);
  assert.deepEqual([cache.read('7:2:3'), cache.read('7:1:4'), cache.isFresh('7:2:3')], [null, null, false]);
  clock = 60;
  assert.deepEqual([cache.isFresh('7:1:3'), cache.read('7:1:3') === RECORD], [false, true]);
});

test('naslov je država, sa budžetom poslije obračuna samo kad je dostupan', () => {
  const Heading = load('components/headquarters/StateHeading.jsx');
  const html = render(Heading, { title: 'Jugoslavija', settlement: { after: -500, inflow: 10, outflow: 20 }, economyTo: '/simulations/7/states/5?tab=economy', otherStates: [{ id: 6, name: 'Srbija', waiting: 2, to: '/simulations/7/states/6' }] });
  assert.match(html, /data-tour="hq-hero"/);
  assert.match(html, /<h1[^>]*>Jugoslavija<\/h1>/);
  assert.match(html, /hq-settlement is-negative[\s\S]*Budžet poslije obračuna/);
  assert.match(html, /Srbija[\s\S]*čeka: 2/);
  assert.doesNotMatch(render(Heading, { title: 'Jugoslavija' }), /obračuna/);
});

test('karta i finansije čekaju red zadataka, a SP i MP dijele isti raspored', () => {
  const player = source('components/headquarters/PlayerHeadquarters.jsx');
  assert.match(player, /useMapPreview\(simulationId, \{ enabled: isSettled/);
  assert.match(player, /useStateSettlement\([^\n]*\{ enabled: isSettled \}/);
  assert.doesNotMatch(player, /autoSeat|single_player/);
});

test('traka partije ne ponavlja HUD, a promjena igrača je u pauzi', () => {
  const bar = source('components/multiplayer/MultiplayerBar.jsx');
  assert.doesNotMatch(bar, /Igras kao|Igraš kao|leaveSeat/);
  assert.match(bar, /MultiplayerProposalsPanel/);
  const pause = source('components/shell/PauseMenu.jsx');
  assert.match(pause, /Promijeni igrača/);
  assert.match(pause, /Boolean\(player\) && !autoSeat/);
});

test('tutorijal: koraci Središta imaju cilj na ekranu svog profila', () => {
  const ids = (profile) => [...new Set(resolveTutorialSteps(profile).map((step) => step.target).filter((target) => target.startsWith('hq')))];
  assert.deepEqual(ids('play'), ['hq', 'hq-hero', 'hq-my-state', 'hq-feed', 'hq-map']);
  assert.deepEqual(ids('full'), ['hq', 'hq-hero', 'hq-tiles', 'hq-feed', 'hq-map']);
});

test('karta Središta pokazuje samo vidljiva naselja i čuva izabranu državu u širokom kadru', () => {
  const record = { ...RECORD, cities: [...RECORD.cities, { id: 4, name: 'Vidljivo susjedno naselje', stateId: 9, cell: 2 }] };
  const focus = buildStateMiniMap(record, { id: 5 }, { wholeMap: true, focused: true });
  assert.deepEqual(focus.cities.map((city) => city.name), ['Beograd', 'Niš', 'Vidljivo susjedno naselje']);
  assert.ok(focus.fog);
  assert.ok(focus.viewBox.width < buildStateMiniMap(record, null, { wholeMap: true, focused: true }).viewBox.width);
  const wide = fitHeadquartersMap(focus.viewBox, 3);
  assert.equal(wide.height, focus.viewBox.height);
  const layout = layoutHeadquartersCities(focus.cities, wide, 0.02);
  assert.ok(layout.labels.some(({ label }) => label === 'Beograd'));
  assert.ok(!layout.labels.some(({ label }) => label === 'Vidljivo susjedno naselje'));
  const close = { ...focus.cities[1], x: focus.cities[0].x + 0.1 };
  const crowded = layoutHeadquartersCities([focus.cities[0], close], wide, 0.02);
  assert.deepEqual(crowded.markers.map(({ name }) => name), ['Beograd']);
});
