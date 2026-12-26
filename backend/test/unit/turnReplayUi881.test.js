import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReplayChanges, resolveReplayCamera, resolveReplayKey } from '../../../frontend/src/utils/turnReplayUi.js';
import {
  MOVE_MS, buildTimeline, buildUnitMotions, phaseProgress, pulseLevel, resolveMotionPoint
} from '../../../frontend/src/utils/mapRenderer/mapTransitionTimeline.js';

// REQ-SW-1378 (Issue #881): šta se promijenilo na mapi i tok prelaza.
const landCells = Array.from({ length: 16 }, (_, cell) => cell);
const states = [{ id: 1, name: 'Alfa', color: '#446688' }, { id: 2, name: 'Beta', color: '#886644' }, { id: 3, name: 'Gama', color: '#448866' }];
const battle = (id, values = {}) => ({ id, name: `Bitka ${id}`, attackerStateId: 1, defenderStateId: 2, frontPosition: 0, targetCells: [8], backlineCells: [4], ...values });
const record = (values = {}) => ({
  map: { cols: 4, rows: 4, cellKm2: 100, landCells, holders: landCells.map((cell) => (cell < 8 ? 1 : 2)), officials: [] },
  states, battles: [], units: [], ...values
});
const withHolders = (base, changes) => ({ ...base, map: { ...base.map, holders: base.map.holders.map((holder, cell) => changes[cell] ?? holder) } });
const texts = (changes) => changes.lines.map(({ text }) => text);

test('promjene: pomjerene jedinice, nova teritorija po državi i nove bitke', () => {
  const previous = record({ units: [{ id: 1, cell: 0 }, { id: 2, cell: 5 }, { id: 3, cell: null }], battles: [battle(1)] });
  const next = withHolders(record({ units: [{ id: 1, cell: 9 }, { id: 2, cell: 5 }, { id: 3, cell: 4 }], battles: [battle(1), battle(2)] }), { 8: 1, 9: 1, 15: 3 });
  const changes = buildReplayChanges(previous, next);
  assert.equal(changes.hasChanges, true);
  assert.deepEqual(changes.moved, [{ id: 1, from: 0, to: 9 }]);
  assert.deepEqual(changes.territory.map(({ name, km2, loserNames }) => [name, km2, loserNames]), [['Alfa', 200, ['Beta']], ['Gama', 100, ['Beta']]]);
  assert.deepEqual(texts(changes), ['Alfa: +200 km²', 'Gama: +100 km²', 'Nova bitka: Bitka 2', 'Od ranije traje 1 bitka', 'Pomjerena je 1 jedinica']);
  assert.equal(buildReplayChanges(previous, next, { ownsState: (id) => id === 3 }).territory[0].name, 'Gama', 'moja država je prva');
});

test('napredovanje u bici je promjena teritorije kao na mapi', () => {
  const changes = buildReplayChanges(record({ battles: [battle(1)] }), record({ battles: [battle(1, { frontPosition: 100 })] }));
  assert.deepEqual(changes.territory.map(({ name, cellCount }) => [name, cellCount]), [['Alfa', 1]]);
});

test('mirna partija nema prikaz, a zamijenjena mapa se ne poredi', () => {
  assert.equal(buildReplayChanges(record(), record()).hasChanges, false);
  assert.equal(buildReplayChanges(null, record()), null);
  assert.equal(buildReplayChanges(record({ map: null }), record()), null);
  const other = record();
  assert.equal(buildReplayChanges(record(), { ...other, map: { ...other.map, landCells: [...landCells.slice(1), 20] } }), null);
});

test('jedinica van vidokruga prije ili poslije poteza ne otkriva put', () => {
  const seen = record({ units: [{ id: 1, cell: 3 }] });
  assert.equal(buildReplayChanges(record(), seen).hasChanges, false, 'tek uočena');
  assert.equal(buildReplayChanges(seen, record()).hasChanges, false, 'nestala u magli');
  const entry = (nodeId, x, memberIds = [nodeId]) => ({ nodeId, x, y: 0, memberIds });
  const { motions, gone } = buildUnitMotions([entry(1, 0), entry(2, 5)], [entry(2, 9), entry(7, 4)]);
  assert.deepEqual(motions.map(({ entry: { nodeId }, origin, isMoving }) => [nodeId, origin?.x ?? null, isMoving]), [[2, 5, true], [7, null, false]]);
  assert.deepEqual(gone.map(({ nodeId }) => nodeId), [1]);
});

test('jedinica izdvojena iz grupe kreće sa mjesta te grupe', () => {
  const { motions, gone } = buildUnitMotions([{ nodeId: 10, x: 2, y: 2, memberIds: [1, 2] }], [{ nodeId: 1, x: 6, y: 2, memberIds: [1] }, { nodeId: 10, x: 2, y: 2, memberIds: [2] }]);
  assert.deepEqual(motions.map(({ origin, isMoving }) => [origin.nodeId, isMoving]), [[10, true], [10, false]]);
  assert.deepEqual(gone, []);
  assert.equal(resolveMotionPoint(motions[0], 0).x, 2);
  assert.equal(resolveMotionPoint(motions[0], 0.5).x, 4);
  assert.equal(resolveMotionPoint(motions[0], 1).x, 6);
});

test('kretanje svih jedinica traje najviše 900 ms, a faza bez sadržaja ne produžava prikaz', () => {
  assert.equal(MOVE_MS, 900);
  const full = buildTimeline({ hasMoves: true, hasTerritory: true, hasNewBattles: true });
  assert.ok(full.territory.start >= full.move.start + full.move.duration && full.glow.start >= full.territory.start + full.territory.duration);
  assert.ok(full.end <= 4500, 'prikaz ne zadržava novine');
  const battleOnly = buildTimeline({ hasNewBattles: true });
  assert.equal(full.end - battleOnly.end, 900 + 500);
  assert.equal(phaseProgress(battleOnly.move, battleOnly.move.start), 1);
  assert.deepEqual([pulseLevel(0), pulseLevel(1000)], [0, 1]);
  assert.ok(pulseLevel(2000) < 1e-9);
});

test('kamera prilazi dijelu mape sa promjenama, a za raštrkane ostaje cijela mapa', () => {
  const world = { x: 0, y: 0, width: 200, height: 100 };
  assert.deepEqual(resolveReplayCamera({ minX: 40, minY: 40, maxX: 60, maxY: 48 }, world), { cx: 50, cy: 44, zoomRatio: 3.5 });
  assert.equal(resolveReplayCamera({ minX: 5, minY: 5, maxX: 195, maxY: 95 }, world), null);
  assert.equal(resolveReplayCamera(null, world), null);
});

test('tasteri: Enter i Esc nastavljaju, dugme zadržava svoj Enter, prečice pregledača rade', () => {
  assert.equal(resolveReplayKey({ key: 'Escape' }, true), 'close');
  assert.equal(resolveReplayKey({ key: 'Enter' }), 'close');
  assert.equal(resolveReplayKey({ key: 'Enter' }, true), 'press');
  assert.equal(resolveReplayKey({ key: ' ', repeat: true }, true), 'ignore');
  assert.equal(resolveReplayKey({ key: 'Tab' }), 'hold');
  assert.equal(resolveReplayKey({ key: 'F5' }), null);
  assert.equal(resolveReplayKey({ key: 'r', ctrlKey: true }), null);
});
