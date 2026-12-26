import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planMoveFight } from '../../../shared/military/index.js';

const COLS = 40;
const ROWS = 80;
const cellOf = (col, row) => row * COLS + col;

function holderAt(col, row) {
  if (col < 20) return 1;
  return row < 40 ? 2 : 3;
}

function unit(id, stateId, cell, strength, extra = {}) {
  return {
    id, armyId: 10, stateId, parentId: null, unitType: extra.unitType ?? 'infantry', cell, strength,
    order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: Boolean(extra.baseBound)
  };
}

function buildWorld({ enemies = [], air = [] } = {}) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), holderAt(col, row));
  }
  const capital = cellOf(2, 40);
  const ground = [
    unit(1, 1, capital, 300),
    unit(2, 1, capital, 200),
    unit(3, 1, capital, 100)
  ];
  const airUnits = air.map((entry, index) => unit(100 + index, 1, entry.cell ?? capital, entry.strength ?? 80, {
    unitType: entry.unitType ?? 'aviation', baseBound: true
  }));
  const own = [...ground, ...airUnits];
  return {
    armyId: 10, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell,
    relations: { enemies: { 1: enemies }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set(enemies), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100 }, baseCell: capital,
    cities: [
      { id: 1, stateId: 1, name: 'Prijestonica', cell: capital },
      { id: 2, stateId: 1, name: 'Sjeverni', cell: cellOf(18, 5) },
      { id: 3, stateId: 1, name: 'Juzni', cell: cellOf(18, 70) },
      { id: 4, stateId: 1, name: 'Unutrasnji', cell: cellOf(8, 40) }
    ],
    airBases: [{ id: 7, stateId: 1, cell: cellOf(16, 20) }],
    units: own, armyUnits: own,
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], goals: [{ id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 20 } }],
    cellCounts: new Map(), stateNames: { 2: 'Sjeverna', 3: 'Južna' }
  };
}

const params = { reserveSharePercent: 20, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true, airRatio: 1.2 };

test('u miru AI siri avijaciju po gradovima/bazama (rebase), ne ostavlja sve u prijestolnici', () => {
  const world = buildWorld({
    air: [
      { cell: cellOf(2, 40), strength: 90 },
      { cell: cellOf(2, 40), strength: 70, unitType: 'helicopter' },
      { cell: cellOf(2, 40), strength: 60 }
    ]
  });
  const plan = planMoveFight(world, params);
  const rebases = plan.actions.filter((action) => action.payload.type === 'rebase');
  assert.ok(rebases.length >= 2, `očekivano bar 2 rebase, bilo ${rebases.length}`);
  const targets = new Set(rebases.map((action) => action.payload.targetCityId ?? `b${action.payload.targetBaseId}`));
  assert.ok(targets.size >= 2, 'avijacija ide na više lokacija');
  assert.ok(plan.notes.some((note) => note.includes('avijacija po gradovima/bazama')));
});

test('u ratu avijacija van dometa ide ka sektoru koji nema pokrica', () => {
  const world = buildWorld({
    enemies: [2],
    air: [{ cell: cellOf(2, 40), strength: 100 }]
  });
  // Neprijatelj na sjeveru pravi sektor daleko od prijestolnice.
  world.units.push(unit(50, 2, cellOf(22, 2), 900, { unitType: 'infantry' }));
  const plan = planMoveFight(world, params);
  const rebases = plan.actions.filter((action) => action.payload.type === 'rebase');
  assert.ok(rebases.length >= 1, 'avijacija se premješta ka frontu');
  assert.ok(rebases[0].reason.includes('najbliže sektoru') || rebases[0].reason.includes('Avijacija'));
});

test('u ratu avijacija sa višak-pokrića ide ka deficitarnom sektoru (REQ-SW-547)', () => {
  const northPost = cellOf(18, 5);
  const world = buildWorld({
    enemies: [2, 3],
    air: [
      { cell: northPost, strength: 120 },
      { cell: northPost, strength: 110 },
      { cell: northPost, strength: 100 }
    ]
  });
  world.units.push(unit(50, 2, cellOf(22, 2), 200, { unitType: 'infantry' }));
  world.units.push(unit(51, 3, cellOf(22, 75), 800, { unitType: 'infantry' }));
  const plan = planMoveFight(world, params);
  const surplus = plan.actions.filter((action) => action.payload.type === 'rebase'
    && String(action.reason).includes('višak-pokrića'));
  assert.ok(surplus.length >= 1, `očekivan rebalance sa višak-pokrića, bilo: ${plan.actions.map((a) => a.reason).join(' | ')}`);
});
