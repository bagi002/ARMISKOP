import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { FakeElement } from '../helpers/frontendFakeDom.js';
import { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1378 (Issue #881): novine i sažetak čekaju prikaz poteza, a prikaz nikad ne zaustavlja igru.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const useTurnReplay = load('hooks/useTurnReplay.js').default;
const useTurnTransition = load('hooks/useTurnTransition.js').default;
const { TurnReplayProvider } = load('context/TurnReplayContext.jsx');
const TurnReplay = load('components/shell/TurnReplay.jsx').default;
const TurnTransition = load('components/shell/TurnTransition.jsx').default;
const ChroniclePopup = load('components/chronicle/ChroniclePopup.jsx').default;
const MapReplayButton = load('components/map/MapReplayButton.jsx').default;
const { announceTurnAdvanced } = load('utils/chronicleUi.js');
const h = React.createElement;
const MAP = '/simulations/9/map';
const PAPER = '/chronicle/editions/latest';

const landCells = Array.from({ length: 16 }, (_, cell) => cell);
const record = (cell) => ({ data: {
  map: { seed: 'proba', cols: 4, rows: 4, cellKm2: 100, landCells, holders: landCells.map(() => 1), officials: landCells.map(() => 1) },
  states: [{ id: 1, name: 'Alfa', color: '#446688' }], cities: [], battles: [], airBases: [],
  units: [{ id: 1, armyId: 1, parentId: null, stateId: 1, type: 'unit', name: 'Prvi', level: 1, number: '1', unitType: 'infantry', dominantTypes: [], personnel: 9, fill: 1, cell, zone: 'field', order: null, engagedBattleId: null }]
} });
const edition = (turnNumber) => ({ data: { turnNumber, month: 1, year: 1960, headline: 'Vijest', stats: [], briefs: [], stories: [], editorial: null,
  lead: { key: 'a', category: 'war', title: 'Vijest', body: 'Tekst.', links: [] } } });

function Shell({ api, multiplayer = {}, isAutomatic = true }) {
  const replay = useTurnReplay(9, multiplayer, { isAutomatic });
  const summary = useTurnTransition({ isWaiting: replay.isHolding });
  api.advance = (turnNumber) => {
    summary.show({ title: `POTEZ ${turnNumber}`, subtitle: 'maj 1960.', changes: [{ label: 'Stanje', value: 'isto', tone: 'neutral' }] });
    replay.start({ turnNumber, dateLabel: 'maj 1960.' });
    announceTurnAdvanced(9);
  };
  return h(TurnReplayProvider, { value: replay.controls },
    h(MapReplayButton, { className: 'proba' }), h(ChroniclePopup, { simulationId: 9 }),
    h(TurnReplay, { replay: replay.shown, isManual: replay.isManual, onClose: replay.close }),
    h(TurnTransition, { transition: summary.transition, isHeld: summary.isHeld, onDismiss: summary.dismiss }));
}

async function open(t, props = {}, { isReduced = false } = {}) {
  const names = ['fetch', 'Path2D', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'dispatchEvent'];
  const original = Object.fromEntries(names.map((name) => [name, globalThis[name]]));
  const { getContext } = FakeElement.prototype;
  Object.assign(globalThis, {
    Path2D: class { moveTo() {} lineTo() {} closePath() {} arc() {} quadraticCurveTo() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    matchMedia: () => ({ matches: isReduced, addEventListener() {}, removeEventListener() {} }),
    dispatchEvent: (event) => document.dispatchEvent(event)
  });
  FakeElement.prototype.getContext = () => ({});
  localStorage.setItem('armiskop.chronicle.read.9', '4');
  const answer = holdFetch();
  const api = {};
  const view = await mount(h(Shell, { api, ...props }));
  t.after(async () => {
    await view.unmount();
    Object.assign(globalThis, original);
    FakeElement.prototype.getContext = getContext;
    localStorage.removeItem('armiskop.chronicle.read.9');
  });
  await answer('GET', PAPER, edition(4));
  await answer('GET', MAP, record(1));
  const has = (selector) => Boolean(document.body.querySelector(selector));
  const shown = () => ['.gs-turn-replay', '.chronicle-modal', '.gs-turn-transition'].filter(has);
  const advance = (turn) => React.act(async () => api.advance(turn));
  return { view, answer, advance, shown, replayButton: () => view.container.querySelector('button.proba') };
}

test('novine stignu prve, ali se otvaraju tek kada igrač nastavi poslije prikaza', async (t) => {
  const game = await open(t);
  assert.ok(game.replayButton().hasAttribute('disabled'), 'prije poteza nema šta da se ponovi');
  await game.advance(5);
  await game.answer('GET', PAPER, edition(5));
  assert.deepEqual(game.shown(), [], 'dok se mapa učitava, ni novine ni sažetak ne iskaču');
  await game.answer('GET', MAP, record(10));
  assert.deepEqual(game.shown(), ['.gs-turn-replay']);
  const dialog = document.body.querySelector('.gs-turn-replay');
  assert.match(dialog.textContent, /Potez 4 → 5/);
  assert.match(dialog.textContent, /Pomjerena je 1 jedinica/);
  assertSameNode(document.activeElement, findButton(dialog, 'Nastavi'));
  await press('Escape');
  assert.deepEqual(game.shown(), ['.chronicle-modal']);
});

test('„Ponovi potez“ pušta iste promjene i ostaje otvoreno do zatvaranja', async (t) => {
  const game = await open(t);
  await game.advance(5);
  await game.answer('GET', PAPER, edition(4));
  await game.answer('GET', MAP, record(10));
  await click(findButton(document.body, 'Nastavi'));
  assert.deepEqual(game.shown(), ['.gs-turn-transition'], 'bez novog izdanja slijedi sažetak');
  await press('Escape');
  await click(game.replayButton());
  assert.deepEqual(game.shown(), ['.gs-turn-replay']);
  assert.ok(findButton(document.body, 'Zatvori'));
  await press('Escape');
  assert.deepEqual(game.shown(), []);
});

test('klik na mapu prekida kretanje i zadržava konačno stanje', async (t) => {
  const game = await open(t);
  await game.advance(5);
  await game.answer('GET', PAPER, edition(5));
  await game.answer('GET', MAP, record(10));
  const map = document.body.querySelector('.gs-turn-replay-map');
  await React.act(async () => map.dispatchEvent(new Event('pointerdown', { bubbles: true })));
  assert.match(document.body.querySelector('.gs-turn-replay-actions').textContent, /ostaje otvoren/);
  assert.deepEqual(game.shown(), ['.gs-turn-replay']);
});

test('potez bez promjene na mapi i greška učitavanja mape puštaju novine odmah', async (t) => {
  const calm = await open(t);
  await calm.advance(5);
  await calm.answer('GET', PAPER, edition(5));
  await calm.answer('GET', MAP, record(1));
  assert.deepEqual(calm.shown(), ['.chronicle-modal']);
  assert.ok(calm.replayButton().hasAttribute('disabled'));
  await press('Escape');

  await calm.advance(6);
  await calm.answer('GET', PAPER, edition(6));
  await calm.answer('GET', MAP, { message: 'Greška' }, 500);
  assert.deepEqual(calm.shown(), ['.chronicle-modal']);
});

test('smanjeno kretanje: novine odmah, a ponavljanje pokazuje konačno stanje', async (t) => {
  const game = await open(t, {}, { isReduced: true });
  await game.advance(5);
  await game.answer('GET', PAPER, edition(5));
  assert.deepEqual(game.shown(), ['.chronicle-modal']);
  await game.answer('GET', MAP, record(10));
  assert.deepEqual(game.shown(), ['.chronicle-modal']);
  await press('Escape');
  await click(game.replayButton());
  assert.match(document.body.querySelector('.gs-turn-replay').textContent, /Prikazano je stanje poslije poteza/);
  assert.ok(!findButton(document.body.querySelector('.gs-turn-replay'), 'Ponovi potez'));
  await press('Escape');
});

test('tokom tutorijala se prikaz ne otvara sam', async (t) => {
  const game = await open(t, { isAutomatic: false });
  await game.advance(5);
  await game.answer('GET', PAPER, edition(5));
  assert.deepEqual(game.shown(), ['.chronicle-modal']);
  await game.answer('GET', MAP, record(10));
  assert.deepEqual(game.shown(), ['.chronicle-modal']);
});
