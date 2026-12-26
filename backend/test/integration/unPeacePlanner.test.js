import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import { planUnHotspots } from '../../../shared/military/unHotspotPolicy.js';
import { selectRiskCities } from '../../src/repositories/un/unRiskCityRepository.js';

// REQ-SW-818 (Issue #261): UN u miru — stalni sastav u bazi, tampon na zaristima.
const COLS = 40;
const ROWS = 40;
const UN = 99;
const cellOf = (col, row) => row * COLS + col;

function unit(id, cell) {
  return { id, armyId: 10, stateId: UN, parentId: null, unitType: 'infantry', cell, strength: 100, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false };
}

// Drzave 1 (zapad), 2 (sredina), 3 (istok); UN nema teritoriju, clanice su 1, 2, 3.
function buildWorld({ relation = 0, enemies = {}, risks = [], units = 4 } = {}) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) {
    holderByCell.set(cellOf(col, row), col < 14 ? 1 : col < 28 ? 2 : 3);
  }
  const own = Array.from({ length: units }, (_value, index) => unit(index + 1, cellOf(2, 20)));
  return {
    armyId: 10, stateId: UN, isUn: true, grid: createHexGrid(COLS, ROWS), holderByCell,
    relations: { enemies: { [UN]: [], ...enemies }, allies: {}, ownStates: { [UN]: [UN, 1, 2, 3] }, passage: {} },
    ownStates: new Set([UN, 1, 2, 3]), enemyStates: new Set(), isAllowed: () => true,
    relationOf: (left, right) => ((left === 2 && right === 3) || (left === 3 && right === 2) ? relation : 0),
    confederationOf: new Map(), rules: { airBaseRadiusKm: 100 }, baseCell: cellOf(2, 20),
    cities: [
      { id: 1, stateId: 1, name: 'Baza', cell: cellOf(2, 20) },
      { id: 2, stateId: 2, name: 'Granicni2', cell: cellOf(26, 20) },
      { id: 3, stateId: 3, name: 'Granicni3', cell: cellOf(30, 20) },
      { id: 4, stateId: 2, name: 'Unutra2', cell: cellOf(16, 5) }
    ],
    airBases: [], units: own, armyUnits: own,
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], goals: [], cellCounts: new Map(), stateNames: { 1: 'Zapadna', 2: 'Srednja', 3: 'Istocna' },
    unRiskCities: risks
  };
}

const params = { reserveSharePercent: 20, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true };
const targets = (plan) => plan.actions.map((action) => action.payload.targetCityId).sort((a, b) => a - b);

test('UN bez zarista drzi stalni sastav u baznom gradu (#261)', () => {
  const world = buildWorld();
  assert.deepEqual(planUnHotspots(world), []);
  const plan = planMoveFight(world, params);
  assert.deepEqual(targets(plan), [1, 1, 1, 1]);
  assert.ok(plan.notes.some((note) => note.includes('nema žarišta')));
});

test('napeti susjedi: UN postepeno salje tampon u gradove uz njihovu granicu (#261)', () => {
  const world = buildWorld({ relation: -70 });
  const [hotspot] = planUnHotspots(world);
  assert.equal(hotspot.kind, 'tension');
  assert.deepEqual([...hotspot.cityIds].sort(), [2, 3]);
  const plan = planMoveFight(world, params);
  const moves = plan.actions.filter((action) => action.reason.startsWith('UN tampon'));
  assert.equal(moves.length, 2, 'najvise trecina sastava (zaokruzeno navise) krece u jednom potezu');
  assert.ok(moves.every((action) => [2, 3].includes(action.payload.targetCityId)));
});

test('rat stranih drzava: tampon krece odmah, rizik ustanka dobija svoj dio postepeno (#261)', () => {
  const world = buildWorld({ enemies: { 2: [3], 3: [2] }, risks: [{ cityId: 4, label: 'Unutra2', sharePercent: 50 }] });
  const hotspots = planUnHotspots(world);
  assert.deepEqual(hotspots.map((entry) => entry.kind), ['war', 'uprising']);
  const plan = planMoveFight(world, params);
  const war = plan.actions.filter((action) => [2, 3].includes(action.payload.targetCityId));
  assert.equal(war.length, 2);
  assert.ok(plan.notes.some((note) => note.includes('rizik ustanka Unutra2 (50%) ×2') && note.includes('odloženo 2')));
});

test('rizik ustanka: manjina od bar 35% sa neprijateljskom maticom (#261)', () => {
  const compositions = new Map([[1, new Map([[10, 600], [20, 400]])], [2, new Map([[10, 800], [20, 200]])]]);
  const risks = selectRiskCities({
    cities: [{ id: 1, name: 'Mjesoviti', stateId: 1 }, { id: 2, name: 'Mirni', stateId: 1 }],
    compositions,
    titular: new Map([[1, 10], [2, 20]]),
    relationOf: () => -40,
    unIds: new Set()
  });
  assert.deepEqual(risks.map((risk) => [risk.cityId, risk.kinStateId, Math.round(risk.sharePercent)]), [[1, 2, 40]]);
});
