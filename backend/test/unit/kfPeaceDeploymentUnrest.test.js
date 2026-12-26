import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import { memberTension, weightedShares } from '../../../shared/military/generalMemberUnrest.js';
import { splitInternalSecurity } from '../../../shared/military/generalInternalSecurity.js';

// Issue #339 (REQ-SW-865/866): raspored vojske KF prema stanju u republikama.
const COLS = 60;
const ROWS = 30;
const cellOf = (col, row) => row * COLS + col;
const BASE = cellOf(5, 15);
const GROUND = 100;
const KF = 1;
const EAST = 2;
const WEST = 3;
const CITIES = [
  ['Prijestonica', 5, 15], ['Zapad sjever', 8, 5], ['Zapad jug', 8, 25],
  ['Istok centar', 50, 15], ['Istok sjever', 47, 5], ['Istok jug', 47, 25]
];

function unit(id, cell = BASE) {
  return { id, armyId: 10, stateId: KF, parentId: GROUND, unitType: 'infantry', cell, strength: 100, order: null,
    engagedBattleId: null, zone: 'active', phase: null, baseBound: false };
}

function buildWorld(units, memberUnrest) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), col < 30 ? WEST : EAST);
  }
  return {
    armyId: 10, stateId: KF, grid: createHexGrid(COLS, ROWS), holderByCell, baseCell: BASE,
    relations: { enemies: { 1: [] }, allies: {}, ownStates: { 1: [KF, EAST, WEST] }, passage: {} },
    ownStates: new Set([KF, EAST, WEST]), enemyStates: new Set(), isAllowed: () => true, relationOf: () => 0,
    rules: { airBaseRadiusKm: 100 }, airBases: [], battles: [], cellCounts: new Map(), stateNames: {},
    goals: [{ id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 20 } }],
    cities: CITIES.map(([name, col, row], index) => ({ id: index + 1, stateId: KF, name, cell: cellOf(col, row) })),
    units, armyUnits: units, memberUnrest,
    armyGroups: [
      { id: GROUND, parentId: null, type: 'holding', isDefault: false, isBranch: true, branchKind: 'ground' },
      ...units.map((entry) => ({ id: entry.id, parentId: entry.parentId, type: 'unit', isDefault: false, unitType: entry.unitType }))
    ]
  };
}

const params = { reserveSharePercent: 20, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true };
const HOT = { stateId: EAST, name: 'Istocna republika', independenceDesire: 75, powerBias: -20, relation: -40 };
const LOYAL = { stateId: WEST, name: 'Zapadna republika', independenceDesire: 15, powerBias: 30, relation: 40 };
const NEUTRAL_EAST = { ...HOT, independenceDesire: 30, powerBias: 0, relation: 10 };
const NEUTRAL_WEST = { ...LOYAL, powerBias: 0 };

function eastCount(memberUnrest) {
  const units = Array.from({ length: 12 }, (_, index) => unit(index + 1));
  const world = buildWorld(units, memberUnrest);
  const plan = planMoveFight(world, params);
  const moves = plan.actions.filter(({ payload }) => payload.type === 'garrison');
  const east = moves.filter(({ payload }) => world.cities.find(({ id }) => id === payload.targetCityId).name.startsWith('Istok'));
  return { east: east.length, total: moves.length, notes: plan.notes };
}

test('napetost republike: zelja za nezavisnoscu i los odnos dizu faktor, lojalna republika ga spusta', () => {
  const hot = memberTension(HOT);
  assert.equal(hot.tension, 0.84);
  assert.equal(hot.factor, 1.76);
  const loyal = memberTension(LOYAL);
  assert.equal(loyal.loyal, true);
  assert.equal(loyal.factor, 0.7);
  assert.equal(memberTension(NEUTRAL_EAST).factor, 1);
});

test('udio po okrugu: bez razlike jednako kao ranije; sa razlikom srazmjerno, najmanje 2 po okrugu', () => {
  assert.deepEqual(weightedShares(7, [1, 1, 1]), [3, 2, 2]);
  assert.deepEqual(weightedShares(12, [0.7, 0.7, 1.72, 1.72]), [2, 2, 4, 4]);
  assert.deepEqual(weightedShares(6, [0.7, 1.9, 1.9]), [2, 2, 2]);
  assert.equal(weightedShares(13, [0.7, 1, 1.9]).reduce((sum, value) => sum + value, 0), 13);
});

test('KF u miru salje vise jedinica u nemirnu republiku, a lojalnu ne ostavlja praznu', () => {
  const neutral = eastCount([NEUTRAL_EAST, NEUTRAL_WEST]);
  const tense = eastCount([HOT, LOYAL]);
  assert.equal(tense.total, 12);
  assert.ok(tense.east > neutral.east, `istok ${tense.east} > ${neutral.east}`);
  assert.ok(tense.total - tense.east >= 2, 'lojalna republika zadrzava garnizone');
  assert.ok(tense.notes.some((note) => note.startsWith('Unutrašnja sigurnost KF: pojačano u Istocna republika')));
  assert.ok(!neutral.notes.some((note) => note.startsWith('Unutrašnja sigurnost KF')));
});

test('vojska koja nije KF (bez memberUnrest) zadrzava raniji raspored', () => {
  const plain = eastCount(undefined);
  const neutral = eastCount([NEUTRAL_EAST, NEUTRAL_WEST]);
  assert.equal(plain.east, neutral.east);
});

test('rat: KF iz rezerve drzi jedinicu u nemirnoj republici, ali ne u republici sa kojom ratuje', () => {
  const units = Array.from({ length: 10 }, (_, index) => unit(index + 1));
  const world = buildWorld(units, [HOT, LOYAL]);
  const blocks = () => units.map((entry) => ({ id: entry.id, unitIds: [entry.id], cell: entry.cell, strength: 100, kind: 'ground' }));
  const pool = blocks();
  const security = splitInternalSecurity(world, pool, 0.2);
  assert.equal(security.actions.length, 1);
  assert.equal(security.strength, 100);
  assert.equal(pool.length, 9);
  assert.equal(security.actions[0].payload.type, 'move');
  assert.ok(security.notes[0].includes('Istocna republika'));

  world.enemyStates = new Set([EAST]);
  assert.equal(splitInternalSecurity(world, blocks(), 0.2).actions.length, 0);
  assert.equal(splitInternalSecurity(buildWorld(units, [HOT]), blocks(), 0).actions.length, 0, 'bez rezerve nema izdvajanja');
});

// Issue #375 (REQ-SW-893): vojna snaga republike utice na raspored zajedno sa zeljom za nezavisnoscu.
const POINTS = { federalPoints: 1000 };
const STRONG_HOT = { ...NEUTRAL_EAST, independenceDesire: 60, relation: 10, armyPoints: 500, ...POINTS };
const WEAK_HOT = { ...STRONG_HOT, armyPoints: 20 };
const STRONG_CALM = { ...NEUTRAL_EAST, independenceDesire: 30, relation: 10, armyPoints: 900, ...POINTS };

test('snaga republike: jaca republika sa zeljom ima veci faktor, bez zelje snaga ne pravi prijetnju', () => {
  const none = memberTension({ ...STRONG_HOT, armyPoints: 0 });
  const weak = memberTension(WEAK_HOT);
  const strong = memberTension(STRONG_HOT);
  assert.equal(none.baseTension, 0.39);
  assert.ok(none.strengthBoost < 0, 'republika bez vojske je manje opasna');
  assert.ok(weak.strengthBoost < strong.strengthBoost);
  assert.equal(strong.strengthBoost, 0.23);
  assert.equal(strong.tension, 0.62);
  assert.ok(strong.factor > weak.factor && weak.factor > none.factor);
  const calm = memberTension(STRONG_CALM);
  assert.equal(calm.tension, 0);
  assert.equal(calm.factor, 1);
  assert.equal(memberTension({ ...HOT, armyPoints: 5000, federalPoints: 1000 }).strengthBoost, 0.35);
  assert.equal(memberTension({ ...HOT, armyPoints: 100 }).strengthPercent, null);
});

test('KF u miru salje vise jedinica u vojno jacu republiku koja tezi nezavisnosti', () => {
  const weak = eastCount([WEAK_HOT, NEUTRAL_WEST]);
  const strong = eastCount([STRONG_HOT, NEUTRAL_WEST]);
  assert.ok(strong.east > weak.east, `jaka ${strong.east} > slaba ${weak.east}`);
  assert.ok(strong.notes.some((note) => note.includes('vojska 50% KF')));
  const calmStrong = eastCount([STRONG_CALM, NEUTRAL_WEST]);
  assert.equal(calmStrong.east, eastCount([NEUTRAL_EAST, NEUTRAL_WEST]).east);
});

test('rat: jaca republika sa umjerenom zeljom ulazi u unutrasnju sigurnost KF, slaba ne', () => {
  const units = Array.from({ length: 10 }, (_, index) => unit(index + 1));
  const blocks = () => units.map((entry) => ({ id: entry.id, unitIds: [entry.id], cell: entry.cell, strength: 100, kind: 'ground' }));
  const strongWorld = buildWorld(units, [{ ...STRONG_HOT, independenceDesire: 62 }]);
  const weakWorld = buildWorld(units, [{ ...WEAK_HOT, independenceDesire: 62 }]);
  assert.equal(splitInternalSecurity(strongWorld, blocks(), 0.2).actions.length, 1);
  assert.equal(splitInternalSecurity(weakWorld, blocks(), 0.2).actions.length, 0);
});

test('i mala vojska (3% KF) cini republiku vise nego duplo opasnijom od republike bez vojske', () => {
  const desire = { ...NEUTRAL_EAST, independenceDesire: 80, relation: 10, ...POINTS };
  const none = memberTension({ ...desire, armyPoints: 0 });
  const small = memberTension({ ...desire, armyPoints: 30 });
  assert.equal(none.tension, 0.26);
  assert.equal(small.tension, 0.54);
  assert.ok(small.tension >= 2 * none.tension);
  assert.ok(small.factor - 1 >= 2 * (none.factor - 1), 'dodatni garnizon bar duplo veci');
  assert.equal(memberTension({ ...desire, armyPoints: undefined }).strength, 1, 'bez podataka raniji raspored');
});
