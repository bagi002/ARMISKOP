import assert from 'node:assert/strict';
import test from 'node:test';
import { MAP_KM_PER_UNIT, buildUnitSymbol, groupUnitsForDisplay } from '../../shared/map/index.js';
import { resolveDominantUnitTypes, resolveStaffingFill } from '../../shared/weapons/unitFormationPolicy.js';

const base = { color: '#2f6f9f', level: 0, number: '112', states: {} };
const glyphKinds = (spec) => buildUnitSymbol(spec).items.filter((item) => item.stroke !== 'currentColor' && item.kind !== 'rect')
  .filter((item) => item.fill !== 'currentColor').map((item) => item.kind);

test('simbol tipa prati APP-6 tablicu', () => {
  assert.deepEqual(glyphKinds({ ...base, unitType: 'infantry' }), ['line', 'line']);
  assert.deepEqual(glyphKinds({ ...base, unitType: 'motorized' }), ['line', 'line', 'line']);
  assert.deepEqual(glyphKinds({ ...base, unitType: 'mechanized' }), ['line', 'line', 'ellipse']);
  assert.deepEqual(glyphKinds({ ...base, unitType: 'armored' }), ['ellipse']);
  assert.deepEqual(glyphKinds({ ...base, unitType: 'artillery' }), ['circle']);
  assert.deepEqual(glyphKinds({ ...base, unitType: 'air_defense' }), ['path', 'circle']);
  assert.ok(buildUnitSymbol({ ...base, unitType: 'special' }).items.some((item) => item.text === 'SF'));
  assert.deepEqual(glyphKinds({ ...base, unitType: 'mixed', dominantTypes: ['armored', 'infantry'] }), ['ellipse', 'line', 'line']);
  assert.deepEqual(glyphKinds({ ...base, unitType: null }), []);
});

test('oznaka velicine: II bataljon, X brigada, XX divizija, XXX armija; Rezerva bez oznake', () => {
  const marks = (level, extra = {}) => buildUnitSymbol({ ...base, unitType: 'infantry', level, ...extra }).items
    .filter((item) => item.kind === 'line' && item.y2 < 0 && item.stroke === 'currentColor').length;
  assert.deepEqual([0, 1, 2, 3].map((level) => marks(level)), [2, 2, 4, 6]);
  assert.equal(marks(1, { isReserveGroup: true }), 0);
});

test('stanja: rezervni sastav isprekidan i providan sa katancem, bitka, povlacenje, AI i traka', () => {
  const symbol = buildUnitSymbol({ ...base, unitType: 'armored', fill: 0.5, states: { reserve: true, battle: true, retreat: true, ai: true } }, { showFill: true });
  const frame = symbol.items[0];
  assert.deepEqual(frame.dash, [5, 3]);
  assert.equal(frame.opacity, 0.5);
  assert.equal(frame.fill, '#2f6f9f');
  assert.ok(symbol.items.some((item) => item.text === 'AI'));
  assert.ok(symbol.items.some((item) => item.kind === 'rect' && item.y === 57 && item.w === 24 && item.fill === '#e8890c'));
  assert.ok(!buildUnitSymbol({ ...base, unitType: 'armored', fill: 0.5 }).items.some((item) => item.y === 57));
});

test('popunjenost i dominantni tipovi', () => {
  assert.equal(resolveStaffingFill([{ current: 50, maximum: 100 }, { current: 9, maximum: 6 }]), 56 / 106);
  assert.equal(resolveStaffingFill([]), null);
  assert.deepEqual(resolveDominantUnitTypes([
    { unitType: 'infantry', personnel: 600 }, { unitType: 'armored', personnel: 900 }, { unitType: 'artillery', personnel: 300 }
  ]), ['armored', 'infantry']);
});

test('grupisanje: formacija izabranog nivoa upija sve svoje jedinice, i udaljene (REQ-SW-493)', () => {
  const far = 70 / MAP_KM_PER_UNIT;
  const nodes = [
    { id: 1, parentId: null, level: 2 },
    { id: 11, parentId: 1, level: 1 },
    { id: 111, parentId: 11, level: 0, x: 0, y: 0 },
    { id: 112, parentId: 11, level: 0, x: 1, y: 0 },
    { id: 113, parentId: 11, level: 0, x: far, y: 0 },
    { id: 12, parentId: 1, level: 0, x: 2, y: 0 }
  ];
  const brigades = groupUnitsForDisplay(nodes, 1);
  assert.equal(brigades.length, 2);
  const group = brigades.find((entry) => entry.nodeId === 11);
  assert.equal(group.count, 3);
  assert.ok(Math.abs(group.x - (1 + far) / 3) < 1e-9);
  assert.ok(brigades.some((entry) => entry.nodeId === 12 && !entry.isGroup));
  const divisions = groupUnitsForDisplay(nodes, 2);
  assert.equal(divisions.length, 1);
  assert.equal(divisions[0].count, 4);
  assert.equal(groupUnitsForDisplay(nodes, 0).length, 4);
});
