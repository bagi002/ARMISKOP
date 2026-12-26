import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { distanceKm } from '../../../shared/military/generalGeometry.js';
import { fitsBrigade, planHierarchy } from '../../../shared/military/generalHierarchyPlanner.js';

const COLS = 120;
const cellOf = (col, row) => row * COLS + col;
const GROUND = 1;
const AIR = 2;

function branch(id, branchKind) {
  return { id, parentId: null, type: 'holding', branchKind, isDefault: false, name: branchKind, zone: 'active' };
}

function unit(id, unitType, cell, parentId = GROUND, extra = {}) {
  return { id, parentId, type: 'unit', unitType, cell, isDefault: false, name: `J${id}`, zone: 'active', phase: null, ...extra };
}

function holding(id, parentId, name = `H${id}`) {
  return { id, parentId, type: 'holding', isDefault: false, name, zone: 'active' };
}

function setup(groups) {
  const army = { groups: [branch(GROUND, 'ground'), branch(AIR, 'air'), ...groups] };
  const world = { grid: createHexGrid(COLS, 60), armyUnits: groups.filter((group) => group.type === 'unit').map((group) => ({ ...group, order: null })) };
  return { army, world };
}

const ofKind = (actions, kind) => actions.filter((action) => action.kind === kind);

test('mjesovita brigada: manevarske jedinice uz jednu jedinicu podrske, po blizini', () => {
  const { army, world } = setup([
    unit(10, 'infantry', cellOf(5, 5)), unit(11, 'mechanized', cellOf(6, 5)), unit(12, 'artillery', cellOf(5, 6)),
    unit(13, 'infantry', cellOf(100, 50)), unit(14, 'artillery', cellOf(7, 6))
  ]);
  const groups = ofKind(planHierarchy(army, world), 'group');
  assert.equal(groups.length, 1);
  assert.deepEqual([...groups[0].memberIds].sort(), [10, 11, 12]);
  assert.equal(groups[0].parentGroupId, GROUND);
});

test('jedinice u rezervnom sastavu ulaze u formacije; u brigadu u rezervnom sastavu samo iz iste zone', () => {
  const reserve = { zone: 'formation', formationStatus: 'reserve' };
  const fresh = setup([
    unit(10, 'infantry', cellOf(5, 5), GROUND, reserve), unit(11, 'infantry', cellOf(5, 6), GROUND, reserve), unit(12, 'mechanized', cellOf(6, 5))
  ]);
  assert.deepEqual([...ofKind(planHierarchy(fresh.army, fresh.world), 'group')[0].memberIds].sort(), [10, 11, 12]);
  const held = { ...holding(20, GROUND), formationStatus: 'reserve' };
  const inherited = { zone: 'formation' };
  const { army, world } = setup([
    held, unit(21, 'infantry', cellOf(5, 5), 20, inherited), unit(22, 'infantry', cellOf(5, 6), 20, inherited),
    unit(23, 'infantry', cellOf(6, 5)), unit(24, 'artillery', cellOf(6, 6), GROUND, reserve)
  ]);
  assert.deepEqual(ofKind(planHierarchy(army, world), 'attach').map((action) => action.groupId), [24]);
});

test('slobodna jedinica se pripaja najblizoj nepopunjenoj brigadi, a holding sa jednom podjedinicom se rasformira', () => {
  const { army, world } = setup([
    holding(20, GROUND), unit(21, 'infantry', cellOf(5, 5), 20), unit(22, 'infantry', cellOf(5, 6), 20),
    unit(23, 'artillery', cellOf(6, 5)),
    holding(30, GROUND), unit(31, 'armored', cellOf(50, 50), 30)
  ]);
  const actions = planHierarchy(army, world);
  assert.deepEqual(ofKind(actions, 'attach').map((action) => [action.groupId, action.parentGroupId]), [[23, 20]]);
  assert.deepEqual(ofKind(actions, 'dissolve').map((action) => action.groupId), [30]);
});

test('divizija nastaje tek kada vid ima dovoljno jedinica, od para najblizih brigada (#258)', () => {
  const brigades = [40, 50, 60].flatMap((id, index) => [
    holding(id, GROUND), ...[1, 2, 3].map((offset) => unit(id + offset, 'infantry', cellOf(5 + index, 5 + offset), id))
  ]);
  const { army, world } = setup(brigades);
  assert.equal(ofKind(planHierarchy(army, world, { divisionMinUnits: 12 }), 'group').length, 0);
  const groups = ofKind(planHierarchy(army, world, { divisionMinUnits: 9 }), 'group');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].level, 2);
  assert.deepEqual([...groups[0].memberIds].sort(), [40, 50]);
});

test('armija nastaje od para divizija tek kada vid ima dovoljno divizija, a vise od armije nema (#258)', () => {
  const groups = [];
  [100, 200, 300].forEach((divisionId, divisionIndex) => {
    groups.push(holding(divisionId, GROUND));
    [1, 2, 3].forEach((brigadeOffset) => {
      const brigadeId = divisionId + brigadeOffset * 10;
      groups.push(holding(brigadeId, divisionId));
      [1, 2, 3].forEach((offset) => groups.push(unit(brigadeId + offset, 'infantry', cellOf(5 + divisionIndex * 3, 5 + brigadeOffset + offset), brigadeId)));
    });
  });
  const { army, world } = setup(groups);
  assert.equal(ofKind(planHierarchy(army, world), 'group').length, 0);
  const [armyGroup, ...rest] = ofKind(planHierarchy(army, world, { armyMinDivisions: 3 }), 'group');
  assert.equal(rest.length, 0);
  assert.equal(armyGroup.memberIds.length, 2);
  assert.equal(armyGroup.level, 3);
  assert.match(armyGroup.reason, /^Nova armija/);
});

test('RV i PVO: puk od jedinica istog tipa, avijacija bez ogranicenja udaljenosti', () => {
  const air = (id, type, cell) => unit(id, type, cell, AIR);
  const { army, world } = setup([
    air(70, 'aviation', cellOf(1, 1)), air(71, 'aviation', cellOf(110, 55)), air(72, 'aviation', cellOf(60, 30)),
    air(73, 'helicopter', cellOf(2, 2)), air(74, 'air_defense', cellOf(3, 3))
  ]);
  const groups = ofKind(planHierarchy(army, world), 'group');
  assert.equal(groups.length, 1);
  assert.deepEqual([...groups[0].memberIds].sort(), [70, 71, 72]);
  assert.match(groups[0].reason, /eskadrila|puk/);
});

test('REQ-SW-730 / #258: avioni i helikopteri cine mjesoviti puk, PVO posebno, ostali se kasnije pripajaju', () => {
  const air = (id, type, parentId = AIR) => unit(id, type, cellOf(id % 50, 5), parentId);
  // Sastav JNA iz tiketa: 2 aviation + 1 helicopter + 1 PVO.
  const { army, world } = setup([air(70, 'aviation'), air(71, 'aviation'), air(72, 'helicopter'), air(73, 'air_defense')]);
  const groups = ofKind(planHierarchy(army, world), 'group');
  assert.deepEqual(groups.map((action) => [...action.memberIds].sort()), [[70, 71, 72]]);
  const next = setup([holding(80, AIR), air(81, 'aviation', 80), air(82, 'aviation', 80), air(83, 'aviation'), air(84, 'helicopter'), air(85, 'air_defense')]);
  assert.deepEqual(planHierarchy(next.army, next.world).map((action) => [action.kind, action.groupId, action.parentGroupId]), [['attach', 83, 80], ['attach', 84, 80]]);
});

const fullBrigade = (id, types = ['infantry', 'infantry', 'infantry', 'artillery']) => [
  holding(id, GROUND), ...types.map((type, index) => unit(id + 1 + index, type, cellOf(5 + index, id % 20), id))
];

test('REQ-SW-731: siroce bez partnera ulazi kao peta jedinica u punu brigadu', () => {
  // JNA iz tiketa: dvije brigade 4/4 i jedan oklopni bataljon.
  const jna = setup([...fullBrigade(40), ...fullBrigade(50), unit(60, 'armored', cellOf(5, 11))]);
  assert.deepEqual(planHierarchy(jna.army, jna.world).map((action) => [action.kind, action.groupId, action.parentGroupId]), [['attach', 60, 50]]);
  // Artiljerija uz brigadu koja vec ima podrsku; sesta jedinica i treca podrska ne ulaze.
  const gun = setup([...fullBrigade(40), unit(60, 'artillery', cellOf(5, 1)), unit(61, 'air_defense', cellOf(6, 1))]);
  assert.deepEqual(ofKind(planHierarchy(gun.army, gun.world), 'attach').map((action) => action.groupId), [60]);
  const packed = setup([...fullBrigade(40, ['infantry', 'infantry', 'infantry', 'infantry', 'artillery']), unit(60, 'armored', cellOf(5, 1))]);
  assert.deepEqual(planHierarchy(packed.army, packed.world), []);
});

test('REQ-SW-731: dvije slobodne manevarske uz punu brigadu prave novu brigadu, ne prepunjavaju staru', () => {
  const { army, world } = setup([...fullBrigade(40), unit(60, 'armored', cellOf(5, 1)), unit(61, 'infantry', cellOf(6, 1)), unit(62, 'artillery', cellOf(7, 1))]);
  const actions = planHierarchy(army, world);
  assert.deepEqual(actions.map((action) => action.kind), ['group']);
  assert.deepEqual([...actions[0].memberIds].sort(), [60, 61, 62]);
});

test('jedinica u bici ili u fazi ulaska u rezervni sastav se ne premjesta', () => {
  const { army, world } = setup([
    unit(10, 'infantry', cellOf(5, 5), GROUND, { engagedBattleId: 9 }), unit(11, 'infantry', cellOf(5, 6), GROUND, { phase: 'entering' }),
    unit(12, 'infantry', cellOf(6, 5)), unit(13, 'infantry', cellOf(6, 6))
  ]);
  // Slobodne 12 i 13 smiju u brigadu (REQ-SW-718: bar 2 manevarske), ali 10 i 11 nikad.
  const touched = planHierarchy(army, world).flatMap((action) => action.memberIds ?? [action.groupId]);
  assert.ok(!touched.includes(10) && !touched.includes(11));
});

test('radijus brigade je parametar (u ratu)', () => {
  const { army, world } = setup([unit(10, 'infantry', cellOf(5, 5)), unit(11, 'infantry', cellOf(15, 5)), unit(12, 'infantry', cellOf(25, 5))]);
  world.enemyStates = new Set([99]);
  assert.equal(ofKind(planHierarchy(army, world, { brigadeKm: 50 }), 'group').length, 0);
  assert.equal(ofKind(planHierarchy(army, world, { brigadeKm: 250 }), 'group').length, 1);
});

test('Issue #232: u miru je radijus brigade isti kao u ratu (teritorijalna brigada), dva bataljona su brigada', () => {
  const { army, world } = setup([unit(10, 'infantry', cellOf(5, 5)), unit(11, 'infantry', cellOf(15, 5)), unit(12, 'infantry', cellOf(25, 5))]);
  const near = distanceKm(world, cellOf(5, 5), cellOf(15, 5));
  assert.equal(ofKind(planHierarchy(army, world, { brigadeKm: near / 2 }), 'group').length, 0, 'garnizoni predaleko: nema brigade');
  assert.equal(ofKind(planHierarchy(army, world, { brigadeKm: near + 1 }), 'group').length, 1);
  const pair = setup([unit(10, 'infantry', cellOf(5, 5)), unit(11, 'mechanized', cellOf(6, 5))]);
  pair.world.enemyStates = new Set([99]);
  const groups = ofKind(planHierarchy(pair.army, pair.world), 'group');
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].memberIds.sort(), [10, 11]);
});

test('sastav brigade', () => {
  assert.equal(fitsBrigade(['infantry', 'mechanized', 'artillery'], 'ground'), true);
  assert.equal(fitsBrigade(['infantry', 'artillery', 'artillery'], 'ground'), false);
  assert.equal(fitsBrigade(['artillery', 'artillery', 'artillery'], 'ground'), true);
  assert.equal(fitsBrigade(['aviation', 'helicopter'], 'air'), true);
  assert.equal(fitsBrigade(['aviation', 'air_defense'], 'air'), false);
  assert.equal(fitsBrigade(['infantry', 'infantry', 'infantry', 'infantry', 'armored'], 'ground'), false);
});

test('#258: u miru divizija od 4 razbacane brigade se rasformira, a od 3 sa istim razmakom ostaje', () => {
  const { world: probe } = setup([]);
  const km = (cols) => distanceKm(probe, cellOf(5, 5), cellOf(5 + cols, 5));
  // Razmak izmedju 300 km (radijus divizije) i 600 km (dvostruki radijus).
  let span = 1;
  while (km(span) <= 330) span += 1;
  assert.ok(km(span) < 600);
  const division = (count) => [holding(500, GROUND), ...Array.from({ length: count }, (_, index) => {
    const id = 510 + index * 10;
    const col = 5 + Math.round((span * index) / (count - 1));
    return [holding(id, 500), unit(id + 1, 'infantry', cellOf(col, 5), id), unit(id + 2, 'infantry', cellOf(col, 6), id)];
  }).flat()];
  const four = setup(division(4));
  assert.deepEqual(ofKind(planHierarchy(four.army, four.world), 'dissolve').map((action) => action.groupId), [500]);
  const three = setup(division(3));
  assert.deepEqual(ofKind(planHierarchy(three.army, three.world), 'dissolve'), []);
});
