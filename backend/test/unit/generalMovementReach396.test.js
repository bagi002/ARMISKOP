import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { ATTACK_REACH_KM, resolveAttackReach } from '../../../shared/military/generalAttackReach.js';
import { buildGoalSectors } from '../../../shared/military/generalSectorPlanner.js';
import { assignSectors } from '../../../shared/military/generalSectorAssign.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import { planArmyGoals, forceRatioVersus } from '../../../shared/military/defenseGoalPlanner.js';
import { INSURGENT_RULES } from '../../../shared/military/generalInsurgentPlanner.js';

// Issue #396: dezorijentisano kretanje AI generala (REQ-SW-900..904).
const COLS = 50;
const ROWS = 20;
const cellOf = (col, row) => row * COLS + col;
const grid = createHexGrid(COLS, ROWS);
const params = { reserveSharePercent: 20, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true };

// Svoja drzava 1 (kolone < 10), neutralni pojas 3 do kolone gap, neprijatelj 2 iza njega.
function holders(gap) {
  const map = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) map.set(cellOf(col, row), col < 10 ? 1 : (col < gap ? 3 : 2));
  }
  return map;
}

function unit(id, cell, strength, order = null, stateId = 1) {
  return { id, armyId: stateId === 1 ? 10 : 20, stateId, parentId: null, unitType: 'infantry', cell, strength, order, engagedBattleId: null, zone: 'active', phase: null, baseBound: false };
}

function generalWorld(gap, { units = [], goals = [] } = {}) {
  const own = units.filter((entry) => entry.stateId === 1);
  return {
    armyId: 10, stateId: 1, grid, holderByCell: holders(gap),
    relations: { enemies: { 1: [2] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set([2]), isAllowed: () => true, relationOf: () => 0,
    rules: { airBaseRadiusKm: 100 }, baseCell: cellOf(2, 10),
    cities: [
      { id: 1, stateId: 1, name: 'Prijestonica', cell: cellOf(2, 10) },
      { id: 2, stateId: 1, name: 'Granicni', cell: cellOf(8, 4) },
      { id: 3, stateId: 1, name: 'Juzni', cell: cellOf(8, 16) },
      { id: 20, stateId: 2, name: 'Daleki', cell: cellOf(gap + 2, 10) },
      { id: 21, stateId: 2, name: 'Dublje', cell: cellOf(gap + 8, 10) }
    ],
    airBases: [], units, armyUnits: own,
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], goals, cellCounts: new Map(), stateNames: { 2: 'Neprijatelj' }
  };
}

const attackGoals = [
  { id: 1, kind: 'defend_state', priority: 2, params: { reserveSharePercent: 20 } },
  { id: 2, kind: 'attack_state', priority: 1, params: { targetStateId: 2, maxTerritoryPercent: 30 } }
];

test('domet napada: zajednicka granica, blizak grad i daleka meta (REQ-SW-900)', () => {
  assert.equal(resolveAttackReach(generalWorld(10), 2).front, true);
  const near = resolveAttackReach(generalWorld(15), 2);
  assert.equal(near.reachable, true);
  assert.equal(near.city.item.id, 20, 'meta je grad najblizi nasoj teritoriji');
  const far = resolveAttackReach(generalWorld(35), 2);
  assert.equal(far.reachable, false);
  assert.ok(far.city.km > ATTACK_REACH_KM);
  assert.equal(resolveAttackReach({ ownStates: new Set([1]), cities: [] }, 2).reachable, true, 'bez mape kao ranije');
});

test('napad bez granice: nema dubokog prodora, blizak grad ostaje meta (REQ-SW-900)', () => {
  const far = buildGoalSectors(generalWorld(35), attackGoals);
  assert.equal(far.sectors.filter((sector) => sector.mode === 'attack').length, 0);
  assert.ok(far.notes.some((note) => note.includes('bez dubokog prodora')), far.notes.join(' | '));
  const near = buildGoalSectors(generalWorld(15), attackGoals);
  const attack = near.sectors.find((sector) => sector.mode === 'attack');
  assert.equal(attack.target.cityId, 20);
});

test('odlozen napad na grad u tudjoj teritoriji ne salje jedinice da drze liniju kod mete (REQ-SW-902)', () => {
  const world = generalWorld(15);
  const enemyCity = world.cities.find((city) => city.id === 20);
  const sector = { goalId: 2, priority: 1, mode: 'attack', center: enemyCity.cell, threat: 1000, label: 'Napad: Daleki', target: { cityId: 20, cell: enemyCity.cell } };
  const pool = [{ id: 1, unitIds: [1], cell: cellOf(2, 10), strength: 50, kind: 'ground', zone: 'active' }];
  const shortages = [];
  const actions = assignSectors(world, [sector], pool, params, { helpCap: 0, fixedUnits: [], shortages });
  assert.equal(actions.length, 0);
  assert.equal(pool.length, 1, 'jedinica ostaje slobodna');
  assert.ok(shortages[0].includes('ostaju na svom frontu'));
  const front = { ...sector, center: cellOf(9, 10), cells: [cellOf(9, 10)], target: { cell: cellOf(15, 10) }, label: 'Napad' };
  const held = assignSectors(world, [front], pool, params, { helpCap: 0, fixedUnits: [], shortages: [] });
  assert.equal(held[0].payload.type, 'move', 'na svom frontu odlozen napad i dalje drzi liniju');
});

test('rat bez fronta: garnizoni svoje teritorije, bez rezerve i bez puta ka dalekoj meti (REQ-SW-903)', () => {
  const stale = { type: 'move', issuedBy: 'general', target: { cell: cellOf(37, 10) } };
  const units = [unit(1, cellOf(2, 10), 300, stale), unit(2, cellOf(3, 10), 200, stale), unit(3, cellOf(4, 10), 100), unit(4, cellOf(5, 10), 150)];
  const plan = planMoveFight(generalWorld(35, { units, goals: attackGoals }), params);
  assert.ok(plan.notes.some((note) => note.startsWith('Rat bez fronta')), plan.notes.join(' | '));
  assert.ok(plan.actions.every((action) => action.payload.type === 'garrison'), JSON.stringify(plan.actions.map((action) => action.payload)));
  assert.equal(plan.actions.length, 4);
  assert.ok(!plan.actions.some((action) => action.reason.startsWith('Rezerva')));
});

test('visak bez zadatka staje ili se vraca na svoju teritoriju (REQ-SW-903)', () => {
  const stale = { type: 'move', issuedBy: 'general', target: { cell: cellOf(40, 10) } };
  const units = [
    unit(1, cellOf(9, 10), 900, { type: 'hold', issuedBy: 'player' }), unit(2, cellOf(5, 3), 300, stale), unit(3, cellOf(12, 10), 300, stale),
    unit(50, cellOf(10, 10), 100, null, 2)
  ];
  const plan = planMoveFight(generalWorld(10, { units, goals: [{ id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 0 } }] }), { ...params, reserveSharePercent: 0 });
  const byUnit = new Map(plan.actions.map((action) => [action.unitIds[0], action]));
  // Issue #690: visak u ratu dobija teritorijalni garnizon umjesto starog puta; hold ostaje rezerva.
  assert.ok(['garrison', 'hold'].includes(byUnit.get(2)?.payload.type), JSON.stringify(plan.actions));
  assert.ok(byUnit.get(2).reason.includes('teritorijalni raspored u ratu') || byUnit.get(2).payload.type === 'hold');
  assert.ok(['garrison', 'move'].includes(byUnit.get(3)?.payload.type), JSON.stringify(plan.actions));
  assert.notEqual(byUnit.get(3)?.payload.targetCell, cellOf(40, 10), 'stari daleki put se ne nastavlja');
});

function defenseWorld({ gap = 10, enemies = [2], points = {}, armies, confederationOf = null }) {
  const holderByCell = holders(gap);
  return {
    stateId: 1, grid, holderByCell, ownStates: new Set([1]), enemies: new Set(enemies), aggressorAgainst: new Set(),
    stateNames: new Map([[2, 'Istok'], [4, 'Jug'], [5, 'Sjever'], [6, 'KF']]), warPlan: null, confederationOf,
    cities: [{ id: 20, name: 'Grad', cell: cellOf(gap + 2, 10), holderStateId: 2, officialStateId: 2 }],
    armyPoints: new Map(Object.entries(points).map(([id, value]) => [Number(id), value])), armies
  };
}

const ministerParams = {
  enableGenerals: true, attackWhenAggressor: true, maxTerritoryPercent: 30, reserveSharePercent: 20, liberate: false,
  counterAttack: true, counterAttackPercent: 150, prepareForWar: false
};
const army = (goals = []) => ({ armyId: 10, name: 'Vojska', baseCell: cellOf(2, 10), goals });
const kinds = (plan) => plan.actions[0].goals.map((goal) => `${goal.kind}:${goal.params.targetStateId ?? ''}`);

test('ministar: nedosezan neprijatelj dobija odbranu granice umjesto napada (REQ-SW-901)', () => {
  const near = planArmyGoals(defenseWorld({ gap: 10, points: { 1: 300, 2: 100 }, armies: [army()] }), ministerParams);
  assert.deepEqual(kinds(near), ['attack_state:2', 'defend_state:']);
  const far = planArmyGoals(defenseWorld({ gap: 35, points: { 1: 300, 2: 0 }, armies: [army()] }), ministerParams);
  assert.deepEqual(kinds(far), ['defend_border:2', 'defend_state:']);
});

test('ministar: najvise dvije ofanzive, zapoceti napad ima prednost (REQ-SW-901)', () => {
  const ongoing = [{ kind: 'attack_state', setBy: 'minister', params: { targetStateId: 5, maxTerritoryPercent: 30 } }];
  const world = defenseWorld({ enemies: [2, 4, 5], points: { 1: 1000, 2: 100, 4: 200, 5: 400 }, armies: [army(ongoing)] });
  world.cities = [];
  world.holderByCell = new Map();
  const goals = kinds(planArmyGoals(world, ministerParams));
  assert.equal(goals.filter((goal) => goal.startsWith('attack_state')).length, 2);
  assert.ok(goals.includes('attack_state:5'), 'zapoceti napad traje');
  assert.ok(goals.includes('attack_state:2'), 'zatim najslabiji neprijatelj');
  assert.ok(goals.includes('defend_border:4'));
});

test('odnos snaga prema clanici KF racuna i vojsku KF (REQ-SW-901)', () => {
  const world = defenseWorld({ enemies: [2, 6], points: { 1: 300, 2: 10, 6: 510 }, armies: [army()], confederationOf: new Map([[2, 6]]) });
  assert.equal(forceRatioVersus(world, 2), 300 / 510, 'poeni KF vec sadrze clanicu');
  const alone = defenseWorld({ enemies: [2], points: { 1: 300, 2: 10, 6: 500 }, armies: [army()], confederationOf: new Map([[2, 6]]) });
  assert.equal(forceRatioVersus(alone, 2), 30, 'KF van rata ne brani clanicu');
});

test('ustanici napadaju samo obliznje gradove (REQ-SW-904)', () => {
  assert.equal(INSURGENT_RULES.maxAttackKm, 150);
});
