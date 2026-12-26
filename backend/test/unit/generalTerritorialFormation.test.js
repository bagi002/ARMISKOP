import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { distanceKm } from '../../../shared/military/generalGeometry.js';
import { planHierarchy } from '../../../shared/military/generalHierarchyPlanner.js';
import { explainHierarchy } from '../../../shared/military/generalPlanNotes.js';

// Issue #232: u miru se brigada, divizija i armija organizuju teritorijalno, po garnizonima jedinica.
const COLS = 120;
const cellOf = (col, row) => row * COLS + col;
const GROUND = 1;
const CAPITAL = cellOf(5, 5);

function unit(id, cell, parentId = GROUND, unitType = 'infantry') {
  return { id, parentId, type: 'unit', unitType, cell, isDefault: false, name: `J${id}`, zone: 'active', phase: null };
}

function holding(id, parentId) {
  return { id, parentId, type: 'holding', isDefault: false, name: `H${id}`, zone: 'active' };
}

function garrisonAt(cell) {
  return { type: 'garrison', issuedBy: 'general', target: { cityId: cell, cell } };
}

function setup(groups, orders = {}) {
  const army = { groups: [{ id: GROUND, parentId: null, type: 'holding', branchKind: 'ground', isDefault: false, name: 'KoV', zone: 'active' }, ...groups] };
  const armyUnits = groups.filter((group) => group.type === 'unit').map((group) => ({ ...group, order: orders[group.id] ?? null }));
  return { army, world: { grid: createHexGrid(COLS, 60), armyUnits } };
}

const ofKind = (actions, kind) => actions.filter((action) => action.kind === kind);
const km = (world, from, to) => distanceKm(world, from, to);

test('u miru se brigada pravi po garnizonima, ne po trenutnom polozaju u prijestonici', () => {
  const far = { 10: garrisonAt(cellOf(5, 5)), 11: garrisonAt(cellOf(100, 5)) };
  const spread = setup([unit(10, CAPITAL), unit(11, CAPITAL)], far);
  assert.equal(ofKind(planHierarchy(spread.army, spread.world), 'group').length, 0, 'garnizoni na suprotnim krajevima');
  const near = setup([unit(10, CAPITAL), unit(11, CAPITAL)], { 10: garrisonAt(cellOf(5, 5)), 11: garrisonAt(cellOf(7, 5)) });
  assert.deepEqual(ofKind(planHierarchy(near.army, near.world), 'group')[0].memberIds.sort(), [10, 11]);
});

test('uz mirnodopski raspored nova jedinica bez naredjenja ceka garnizon prije grupisanja', () => {
  const { army, world } = setup([unit(10, CAPITAL), unit(11, CAPITAL)]);
  world.peaceGarrisons = true;
  const actions = planHierarchy(army, world);
  assert.equal(ofKind(actions, 'group').length, 0);
  assert.ok(explainHierarchy(army, world, { group: true }, actions).some((note) => note.includes('čeka garnizon')));
  world.peaceGarrisons = false;
  assert.equal(ofKind(planHierarchy(army, world), 'group').length, 1, 'bez mirnodopskog rasporeda vazi trenutni polozaj');
});

test('u miru se brigada razbacana po drzavi rasformira, a u ratu ostaje', () => {
  const groups = [holding(50, GROUND), unit(10, CAPITAL, 50), unit(11, cellOf(100, 5), 50)];
  const peace = setup(groups);
  const dissolve = ofKind(planHierarchy(peace.army, peace.world), 'dissolve');
  assert.deepEqual(dissolve.map(({ groupId }) => groupId), [50]);
  assert.ok(dissolve[0].reason.includes('predaleko'));
  assert.equal(dissolve[0].spread, true, 'izvrsilac smije rasformirati formaciju sa vise podjedinica');
  const war = setup(groups);
  war.world.enemyStates = new Set([99]);
  assert.equal(ofKind(planHierarchy(war.army, war.world), 'dissolve').length, 0);
});

test('divizija je teritorijalna: rasformira se tek preko dvostrukog radijusa divizije', () => {
  const probe = setup([]);
  // Radijus brigade: trecina razmaka dvije brigade, pa je razmak unutar dvostrukog radijusa divizije (4 x brigada).
  const brigadeKm = km(probe.world, cellOf(5, 5), cellOf(21, 5)) / 3;
  const groups = (col) => [
    holding(70, GROUND), holding(50, 70), holding(51, 70),
    unit(10, cellOf(5, 5), 50), unit(11, cellOf(6, 5), 50), unit(12, cellOf(col, 5), 51), unit(13, cellOf(col + 1, 5), 51)
  ];
  const near = setup(groups(20));
  assert.ok(km(near.world, cellOf(5, 5), cellOf(21, 5)) <= brigadeKm * 4);
  assert.equal(ofKind(planHierarchy(near.army, near.world, { brigadeKm }), 'dissolve').length, 0);
  const far = setup(groups(110));
  assert.ok(km(far.world, cellOf(5, 5), cellOf(111, 5)) > brigadeKm * 4);
  assert.deepEqual(ofKind(planHierarchy(far.army, far.world, { brigadeKm }), 'dissolve').map(({ groupId }) => groupId), [70]);
});
