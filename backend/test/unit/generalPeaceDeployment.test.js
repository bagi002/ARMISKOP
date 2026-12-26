import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';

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

function buildWorld({ enemies = [], neighborUnits = [], startCell = null, relation = 0 } = {}) {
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
    relationOf: (_from, to) => to === 2 ? relation : 0,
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

const garrisons = (plan) => plan.actions.filter(({ payload }) => payload.type === 'garrison');

function recordOrders(world, actions) {
  for (const action of actions) {
    const city = world.cities.find(({ id }) => id === action.payload.targetCityId);
    for (const id of action.unitIds) {
      const own = world.armyUnits.find((entry) => entry.id === id);
      own.order = { type: 'garrison', issuedBy: 'general', target: { cityId: city.id, cell: city.cell } };
    }
  }
}

function addGround(world) {
  const extra = unit(5, 1, cellOf(2, 40), 250);
  world.armyUnits.push(extra);
  world.armyGroups.push({ id: extra.id, parentId: null, type: 'unit', isDefault: false });
  world.units.push(extra);
}

test('u miru general izdaje garnizon u svim dostupnim gradovima', () => {
  const plan = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] }), params);
  assert.deepEqual(garrisons(plan).map(({ payload }) => payload.targetCityId).sort(), [1, 2, 3, 4]);
  assert.ok(plan.notes.some((note) => note.includes('raspored po gradovima 4/4')));
  assert.ok(plan.notes.includes('Granična prednost: nijedna.'));
  assert.ok(plan.actions.every((action) => action.payload.type === 'garrison'));
});

test('granica dobija visak samo kod teskog odnosa, a smirivanje vraca ravnomjeran raspored', () => {
  const world = buildWorld({ relation: -59, neighborUnits: [unit(50, 2, cellOf(22, 2), 9000, 20)] });
  addGround(world);
  const targets = (plan) => garrisons(plan).map(({ payload }) => payload.targetCityId).sort();
  assert.deepEqual(targets(planMoveFight(world, params)), [1, 1, 2, 3, 4]);
  world.relationOf = (_from, to) => to === 2 ? -60 : 0;
  const reinforced = planMoveFight(world, params);
  assert.deepEqual(targets(reinforced), [1, 2, 2, 3, 4]);
  assert.ok(reinforced.notes.some((note) => note.includes('Sjeverna (odnos -60)')));
  recordOrders(world, garrisons(reinforced));
  world.relationOf = () => 0;
  assert.deepEqual(targets(planMoveFight(world, params)), [1]);
});

test('bez kopnene veze nema neizvrsivih garnizona i rucna naredjenja ostaju', () => {
  const world = buildWorld();
  for (let col = 0; col < 20; col += 1) world.holderByCell.delete(cellOf(col, 30));
  world.isAllowed = (cell) => world.holderByCell.get(cell) === 1;
  world.armyUnits[0].order = { type: 'hold', issuedBy: 'gm' };
  const plan = planMoveFight(world, params);
  assert.ok(garrisons(plan).every(({ groupId, payload }) => groupId !== 1 && payload.targetCityId !== 2));
  assert.ok(plan.notes.some((note) => note.includes('raspored po gradovima 3/4')));
});

test('mirnodopski raspored se moze iskljuciti i ne vazi u ratu', () => {
  assert.equal(planMoveFight(buildWorld(), { ...params, peaceBorderWatch: false }).actions.length, 0);
  const war = planMoveFight(buildWorld({ enemies: [2] }), params);
  assert.ok(!war.actions.some((action) => action.reason.includes('mirnodopski raspored')));
});

test('garnizonski nalozi ostaju stabilni i dok su jedinice na putu', () => {
  const first = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] }), params);
  const world = buildWorld({ neighborUnits: [unit(50, 2, cellOf(38, 38), 9000, 20)] });
  assert.deepEqual(garrisons(planMoveFight(world, params)), garrisons(first));
  recordOrders(world, garrisons(first));
  const repeated = planMoveFight(world, params);
  assert.equal(garrisons(repeated).length, 0);
  assert.ok(repeated.notes.some((note) => note.includes('zadržano 4, novih naloga 0')));
});

function singleBrigadeWorld() {
  const world = buildWorld();
  world.armyGroups = [
    { id: 90, parentId: null, type: 'holding', isDefault: false, isBranch: false },
    ...world.armyUnits.map((entry) => ({ id: entry.id, parentId: 90, type: 'unit', isDefault: false }))
  ];
  world.armyUnits.forEach((entry) => { entry.parentId = 90; });
  return world;
}

test('Issue #232: brigada u miru nije blok, svaki bataljon dobija svoj grad', () => {
  const moves = garrisons(planMoveFight(singleBrigadeWorld(), params));
  assert.equal(moves.length, 4);
  assert.ok(moves.every(({ groupId, unitIds }) => unitIds.length === 1 && unitIds[0] === groupId));
  assert.deepEqual(moves.map(({ payload }) => payload.targetCityId).sort(), [1, 2, 3, 4], 'pokrivena je cijela teritorija');
});

test('Issue #232: brigada skupljena u centralnom gradu se rasporedjuje po teritoriji', () => {
  const world = singleBrigadeWorld();
  const central = world.cities.find(({ id }) => id === 4);
  world.armyUnits.forEach((entry) => {
    entry.cell = central.cell;
    entry.order = { type: 'garrison', issuedBy: 'general', target: { cityId: central.id, cell: central.cell } };
  });
  const moves = garrisons(planMoveFight(world, params));
  assert.equal(moves.length, 3, 'jedan bataljon ostaje u centralnom gradu');
  assert.deepEqual(moves.map(({ payload }) => payload.targetCityId).sort(), [1, 2, 3]);
});

test('Issue #232: jedina jedinica ostaje u baznom gradu; bez baznog grada ide u centralni', () => {
  const world = buildWorld();
  world.armyUnits = world.armyUnits.slice(0, 1);
  world.units = world.armyUnits;
  world.armyGroups = world.armyGroups.slice(0, 1);
  assert.equal(garrisons(planMoveFight(world, params))[0].payload.targetCityId, 1);
  world.baseCell = null;
  assert.equal(garrisons(planMoveFight(world, params))[0].payload.targetCityId, 4);
});

test('u miru general rasporedjuje i rezervni sastav po gradovima (garrison)', () => {
  const world = buildWorld();
  const reserve = unit(20, 1, cellOf(2, 40), 180);
  reserve.zone = 'formation';
  world.armyUnits.push(reserve);
  world.armyGroups.push({ id: 20, parentId: null, type: 'unit', isDefault: false });
  world.units.push(reserve);
  const plan = planMoveFight(world, params);
  const garrison = garrisons(plan).filter(({ groupId }) => groupId === reserve.id);
  assert.ok(garrison.length >= 1, 'rezervni sastav dobija garnizon u grad');
  assert.ok(garrison.every((action) => Number.isInteger(action.payload.targetCityId)));
  assert.ok(garrison.every((action) => action.reason.includes('rezervni sastav')));
  assert.ok(plan.notes.some((note) => note.includes('rezervni sastav')));
});

test('Issue #232: jedinica u ulasku u aktivni sastav drzi svoj grad, general ne salje jos jednu tamo', () => {
  const world = buildWorld();
  const north = world.cities.find(({ id }) => id === 2);
  const entering = unit(30, 1, north.cell, 120);
  entering.phase = 'entering';
  world.armyUnits.push(entering);
  world.units.push(entering);
  world.armyGroups.push({ id: 30, parentId: null, type: 'unit', isDefault: false });
  world.armyUnits.slice(0, 4).forEach((entry, index) => {
    const city = world.cities[[0, 2, 3, 0][index]];
    entry.order = { type: 'garrison', issuedBy: 'general', target: { cityId: city.id, cell: city.cell } };
  });
  const moves = garrisons(planMoveFight(world, params));
  assert.ok(moves.every(({ payload }) => payload.targetCityId !== 2), 'Sjeverni vec ima posadu');
});


test('#260: PVO (vid RV i PVO) pokriva cijelu zemlju nezavisno od KoV i ne broji se u okruge', () => {
  const world = buildWorld();
  // Bataljoni 1-2 su u KoV, 3-4 su PVO u RV i PVO; svi su u prijestonici.
  world.armyUnits.forEach((entry) => { entry.parentId = entry.id <= 2 ? 100 : 200; });
  world.armyUnits.filter((entry) => entry.id > 2).forEach((entry) => { entry.unitType = 'air_defense'; });
  world.armyGroups = [
    { id: 100, parentId: null, type: 'holding', isDefault: false, isBranch: true, branchKind: 'ground' },
    { id: 200, parentId: null, type: 'holding', isDefault: false, isBranch: true, branchKind: 'air' },
    ...world.armyUnits.map((entry) => ({ id: entry.id, parentId: entry.parentId, type: 'unit', isDefault: false }))
  ];
  const plan = planMoveFight(world, params);
  const cityOf = (id) => garrisons(plan).find((action) => action.unitIds.includes(id))?.payload.targetCityId ?? 1;
  // PVO: prvi u prijestonici, drugi u gradu najdaljem od nje.
  assert.ok([cityOf(3), cityOf(4)].includes(1));
  assert.ok([cityOf(3), cityOf(4)].some((cityId) => cityId === 2 || cityId === 3));
  assert.ok(plan.notes.some((note) => note.startsWith('PVO po cijeloj zemlji')));
  // KoV: samo dvije jedinice, jedan okrug; PVO ne mijenja broj okruga.
  assert.ok(plan.notes.some((note) => note.startsWith('Vojni okruzi: 1;')));
});
