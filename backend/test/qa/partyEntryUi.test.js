import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildJoinAddress, describeEntryError, describeLobby, describeLostSeat, describePresenceCount, describeSeat, formatElapsed,
  resolveEntryFocus, resolveEntryPhase
} from '../../../frontend/src/utils/partyEntryUi.js';
import { applyUiVariant, holdUiVariant } from '../../../frontend/src/utils/uiVariant.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-962 (Issue #480): izbor igrača i čekaonica prije okvira partije.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const module = (name) => loadFrontendModule(fileURLToPath(new URL(name, SRC)));
const source = (name) => readFileSync(new URL(name, SRC), 'utf8');
const ANA = { id: 1, name: 'Ana', color: '#4f8cff' };
const MARKO = { id: 2, name: 'Marko' };
const MP = { usesSeats: true, autoSeat: false, simulationId: 7, players: [ANA, MARKO] };
const never = () => false;
const always = () => true;

test('faza ulaza: MP bira igrača pa čeka, SP ulazi sam, GM odmah', () => {
  assert.equal(resolveEntryPhase({ isLoading: true }, never), 'loading');
  assert.equal(resolveEntryPhase({ isLoading: true, loadError: 'x' }, never), 'load-failed');
  assert.equal(resolveEntryPhase({ usesSeats: false }, never), 'game');
  assert.equal(resolveEntryPhase(MP, never), 'seats');
  assert.equal(resolveEntryPhase({ ...MP, player: ANA }, never), 'lobby');
  assert.equal(resolveEntryPhase({ ...MP, player: ANA }, always), 'game');
  const sp = { usesSeats: true, autoSeat: true, players: [ANA], simulationId: 8 };
  assert.equal(resolveEntryPhase(sp, never), 'claim');
  assert.equal(resolveEntryPhase({ ...sp, player: ANA }, never), 'game');
  assert.equal(resolveEntryPhase({ ...sp, autoSeatError: 'Nema veze' }, never), 'claim-failed');
  assert.equal(resolveEntryPhase({ ...sp, lostSeat: ANA }, never), 'claim-failed');
});

test('fokus: ekran koji nešto traži dobija naslov, partija poslije njega sadržaj, a automatski ulazak ga ne pomjera', () => {
  assert.equal(resolveEntryFocus('loading', 'seats'), 'party-entry-title');
  assert.equal(resolveEntryFocus('seats', 'lobby'), 'party-entry-title');
  assert.equal(resolveEntryFocus('lobby', 'game'), 'gs-content');
  assert.equal(resolveEntryFocus('game', 'seats'), 'party-entry-title');
  assert.equal(resolveEntryFocus('claim-failed', 'game'), 'gs-content');
  assert.equal(resolveEntryFocus('claim', 'game'), null);
  assert.equal(resolveEntryFocus('loading', 'game'), null);
  assert.equal(resolveEntryFocus(null, 'lobby'), null);
  assert.equal(resolveEntryFocus('lobby', 'lobby'), null);
});

test('mjesto: slobodno, zauzeto, moje i bez države imaju svoj tekst, prisustvo i radnju', () => {
  const states = [{ id: 1, name: 'Jugoslavija' }, { id: 2, name: 'Rumunija' }];
  const free = describeSeat({ ...ANA, claim: { state: 'free', secondsAgo: null } }, states);
  assert.deepEqual([free.label, free.presence, free.action, free.statesText, free.note], ['Slobodno', 'Nije na mreži', 'Uđi', 'Jugoslavija, Rumunija', '']);
  const busy = describeSeat({ ...ANA, claim: { state: 'busy', secondsAgo: 7 } }, states);
  assert.deepEqual([busy.label, busy.action], ['Zauzeto', 'Preuzmi mjesto']);
  assert.match(busy.presence, /^Na mreži na drugom računaru · javljanje prije 7 s$/);
  const mine = describeSeat({ ...ANA, claim: { state: 'mine', secondsAgo: 2 } }, states);
  assert.deepEqual([mine.label, mine.presence, mine.action], ['Tvoje mjesto', 'Na ovom računaru', 'Nastavi']);
  const empty = describeSeat({ ...ANA, claim: { state: 'free', secondsAgo: 180 } }, []);
  assert.deepEqual([empty.statesText, empty.action, empty.presence], ['Bez države', 'Uđi', 'Nije na mreži · posljednji put prije 3 min']);
  assert.match(empty.note, /ne vodi nijednu državu/);
  assert.deepEqual([59, 60, 3600, 86400, 172800, 11 * 86400, 21 * 86400].map(formatElapsed), ['59 s', '1 min', '1 h', '1 dan', '2 dana', '11 dana', '21 dan']);
});

test('čekaonica govori o prisustvu i imenuje ko nedostaje', () => {
  const seats = [{ name: 'Ana', present: true }, { name: 'Marko', present: false }, { name: 'Milica', present: false }];
  const lobby = { total: 3, presentCount: 1, isComplete: false, seats };
  assert.equal(describePresenceCount(lobby), 'Prisutni 1 od 3');
  assert.equal(describeLobby(lobby), 'Čekamo: Marko, Milica.');
  assert.equal(describeLobby({ ...lobby, isComplete: true }), 'Svi igrači su prisutni. Partija počinje…');
  assert.equal(describeLobby({ ...lobby, seats: [seats[0]] }), 'Svaki igrač mora biti na svom računaru.');
  assert.doesNotMatch(describeLobby(lobby) + describePresenceCount(lobby), /sprem/i);
});

test('poruke: izgubljeno mjesto, veza i adresa za ostale igrače', () => {
  assert.match(describeLostSeat(ANA, false), /Mjesto „Ana“ je preuzeo drugi računar/);
  assert.match(describeLostSeat(ANA, true), /Partiju je otvorio drugi računar/);
  assert.equal(describeLostSeat(null, false), '');
  assert.match(describeEntryError(new TypeError('Failed to fetch')), /Nema veze/);
  assert.equal(describeEntryError(Object.assign(new Error('Igrac nije pronadjen.'), { status: 404 })), 'Ovo mjesto više ne postoji u partiji.');
  assert.equal(buildJoinAddress({ protocol: 'http:', hostname: '192.168.1.5', port: '5173' }).url, 'http://192.168.1.5:5173/simulations');
  const local = { protocol: 'http:', hostname: 'localhost', port: '5173' };
  assert.deepEqual(buildJoinAddress(local), { isLocal: true, url: null });
  assert.equal(buildJoinAddress(local, '192.168.1.5', 42).url, 'http://192.168.1.5:5173/simulations/42');
  assert.equal(buildJoinAddress({ protocol: 'https:', hostname: 'host.test' }, null, 8).url, 'https://host.test/simulations/8');
  assert.equal(buildJoinAddress(undefined), null);
});

test('ulaz drži Atlas i na linku ka vojsci, ratu i marketu, a partija dobija varijantu putanje', () => {
  const root = { dataset: {} };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { pathname: '/simulations/7/wars' } });
  try {
    const release = holdUiVariant('atlas', root);
    for (const path of ['armies/3', 'wars', 'market']) assert.equal(applyUiVariant(`/simulations/7/${path}`, root), 'atlas', path);
    release();
    assert.equal(root.dataset.uiVariant, 'stab');
    assert.equal(applyUiVariant('/simulations/7', root), 'atlas');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'location', previous);
    else delete globalThis.location;
  }
});

test('red mjesta i okvir ulaza se iscrtavaju bez HUD-a', () => {
  const SeatRow = module('components/multiplayer/SeatRow.jsx').default;
  const row = renderInRouter(React.createElement(SeatRow, {
    seat: { ...ANA, claim: { state: 'busy', secondsAgo: 4 } }, states: [{ id: 1, name: 'Jugoslavija' }], isSelected: true, onSelect() {}, onTake() {}
  }));
  assert.match(row, /Ana/);
  assert.match(row, /Jugoslavija/);
  assert.match(row, /Zauzeto/);
  assert.match(row, /Preuzmi mjesto/);
  const Frame = module('components/multiplayer/PartyEntryFrame.jsx').default;
  const frame = renderInRouter(React.createElement(Frame, { simulationName: 'LAN veče', mode: 'gm_multiplayer', title: 'Čekaonica' }));
  assert.match(frame, /<h1 id="party-entry-title" tabindex="-1">Čekaonica<\/h1>/);
  assert.match(frame, /LAN veče/);
  assert.match(frame, /GM multiplayer/);
});

test('okvir partije se montira tek unutar ulaza, a „Promijeni igrača“ i dalje oslobađa mjesto', () => {
  const layout = source('layout/AppLayout.jsx');
  assert.ok(layout.indexOf('<SimulationMultiplayerGate>') < layout.indexOf('<GameShell '), 'ulaz je iznad okvira');
  assert.ok(layout.indexOf('</GameShell>') < layout.indexOf('</SimulationMultiplayerGate>'));
  assert.match(source('components/shell/PauseMenu.jsx'), /item\.key === 'seat'[\s\S]*leaveSeat\(\)/);
  assert.match(source('hooks/useAutoSeat.js'), /if \(autoSeatId && !isLost\) claimAutoSeat\(\)/);
});
