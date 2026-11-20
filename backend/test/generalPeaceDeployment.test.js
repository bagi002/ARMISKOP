import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../shared/map/hexGrid.js';
import { planMoveFight } from '../../shared/military/generalMoveFightPlanner.js';

const COLS = 40;
const ROWS = 80;
const cellOf = (col, row) => row * COLS + col;

function holderAt(col, row) {
  if (col < 20) return 1;
  return row < 40 ? 2 : 3;
}

function unit(id, stateId, cell, strength, armyId = 10) {
  return { id, armyId, stateId, parentId: null, unitType: 'infantry', cell, strength, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false };
}

function buildWorld({ enemies = [], neighborUnits = [], startCell = null } = {}) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), holderAt(col, row));
  const base = startCell ?? cellOf(2, 40);
  const own = [
    unit(1, 1, base, 300),
    unit(2, 1, base, 200),
    unit(3, 1, base, 100),
    unit(4, 1, base, 150)
  ];
  return {
    armyId: 10, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell,
    relations: { enemies: { 1: enemies }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set(enemies), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100 }, baseCell: cellOf(2, 40),
    cities: [
      { id: 1, stateId: 1, name: 'Prijestonica', cell: cellOf(2, 40) },
      { id: 2, stateId: 1, name: 'Sjeverni', cell: cellOf(18, 5) },
      { id: 3, stateId: 1, name: 'Juzni', cell: cellOf(18, 70) },
      { id: 4, stateId: 1, name: 'Unutrasnji', cell: cellOf(8, 40) },
      { id: 5, stateId: 2, name: 'SjeverStrani', cell: cellOf(30, 2) }
    ],
    airBases: [], units: [...own, ...neighborUnits], armyUnits: own,
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], goals: [{ id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 20 } }],
    cellCounts: new Map(), stateNames: { 2: 'Sjeverna', 3: 'Juzna' }
  };
}

const params = { reserveSharePercent: 20, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true };

test('u miru general siri jedinice po svojim gradovima umjesto gomilanja', () => {
  const plan = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] }), params);
  const moves = plan.actions.filter((action) => action.payload.type === 'move');
  // Jedna jedinica ostaje u prijestolnici (vec je tamo); ostale idu u druge gradove.
  assert.ok(moves.length >= 3, `ocekivano bar 3 poteza, bilo ${moves.length}`);
  const targets = new Set(moves.map((action) => action.payload.targetCell));
  assert.ok(targets.size >= 3, 'jedinice idu u vise gradova');
  assert.ok(!targets.has(cellOf(2, 40)) || moves.length >= 3);
  assert.ok(!plan.actions.some((action) => action.reason.startsWith('Rezerva:')), 'u miru nema rezerve u prijestolnici');
  assert.ok(plan.notes.some((note) => note.includes('raspored po gradovima')));
  assert.ok(moves.every((action) => action.reason.includes('mirnodopski raspored')));
});

test('granicni gradovi imaju prednost kad ima viska jedinica', () => {
  const world = buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] });
  // Pet jedinica, cetiri svoja grada: jedan grad dobija dvije; jaci sjeverni pojas ima prednost.
  world.armyUnits.push(unit(5, 1, cellOf(2, 40), 250));
  world.armyGroups.push({ id: 5, parentId: null, type: 'unit', isDefault: false });
  world.units.push(world.armyUnits[4]);
  const plan = planMoveFight(world, params);
  const byTarget = new Map();
  plan.actions.filter((action) => action.payload.type === 'move').forEach((action) => {
    byTarget.set(action.payload.targetCell, (byTarget.get(action.payload.targetCell) ?? 0) + 1);
  });
  assert.ok([...byTarget.values()].some((count) => count >= 2), 'visak ide u vec ponderisan grad');
  assert.ok(byTarget.has(cellOf(18, 5)), 'sjeverni granicni grad je pokriven');
  assert.ok(byTarget.has(cellOf(18, 70)), 'juzni granicni grad je pokriven');
});

test('mirnodopski raspored se moze iskljuciti i ne vazi u ratu', () => {
  assert.equal(planMoveFight(buildWorld(), { ...params, peaceBorderWatch: false }).actions.length, 0);
  const war = planMoveFight(buildWorld({ enemies: [2] }), params);
  assert.ok(!war.actions.some((action) => action.reason.includes('mirnodopski raspored')));
});

// REQ-SW-497/530: stigle jedinice u gradu ostaju; ciljevi se ne ljuljaju zbog pomjeranja stranih jedinica.
test('mirnodopski raspored po gradovima je stabilan iz poteza u potez', () => {
  const first = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] }), params);
  const moved = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(38, 38), 900, 20)] }), params);
  const targets = (plan) => plan.actions.map((action) => `${action.groupId}:${action.payload.targetCell}`).sort();
  assert.deepEqual(targets(moved), targets(first));

  const world = buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] });
  const plan = planMoveFight(world, params);
  plan.actions.forEach((action) => {
    const own = world.armyUnits.find((entry) => entry.id === action.groupId);
    own.cell = action.payload.targetCell;
    own.order = { type: 'hold', completedFrom: 'move', issuedBy: 'general', target: { cell: action.payload.targetCell } };
  });
  assert.equal(planMoveFight(world, params).actions.length, 0, 'stigle jedinice se ne pomjeraju');
});

test('brigada u miru ide cijela u isti grad (teritorijalna odrednica)', () => {
  const world = buildWorld();
  const holdingId = 90;
  world.armyGroups = [
    { id: holdingId, parentId: null, type: 'holding', isDefault: false, isBranch: false },
    ...world.armyUnits.map((entry) => ({ id: entry.id, parentId: holdingId, type: 'unit', isDefault: false }))
  ];
  world.armyUnits.forEach((entry) => { entry.parentId = holdingId; });
  const plan = planMoveFight(world, params);
  const moves = plan.actions.filter((action) => action.payload.type === 'move');
  assert.equal(moves.length, 1, 'cijela brigada je jedan potez');
  assert.equal(moves[0].groupId, holdingId);
  assert.equal(moves[0].unitIds.length, 4);
});

test('u miru general rasporedjuje i rezervni sastav po gradovima (garrison)', () => {
  const world = buildWorld();
  const reserve = unit(20, 1, cellOf(2, 40), 180);
  reserve.zone = 'formation';
  world.armyUnits.push(reserve);
  world.armyGroups.push({ id: 20, parentId: null, type: 'unit', isDefault: false });
  world.units.push(reserve);
  const plan = planMoveFight(world, params);
  const garrison = plan.actions.filter((action) => action.payload.type === 'garrison');
  assert.ok(garrison.length >= 1, 'rezervni sastav dobija garnizon u grad');
  assert.ok(garrison.every((action) => Number.isInteger(action.payload.targetCityId)));
  assert.ok(garrison.every((action) => action.reason.includes('rezervni sastav')));
  assert.ok(plan.notes.some((note) => note.includes('rezervni sastav')));
});
