import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { explainHierarchy, explainRefill, planHierarchy } from '../../../shared/military/index.js';

// REQ-SW-732: napomene kada popuna i reorganizacija nemaju sta da rade.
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

function setup(groups) {
  const army = { groups: [branch(GROUND, 'ground'), branch(AIR, 'air'), ...groups] };
  const world = { grid: createHexGrid(COLS, 60), armyUnits: groups.filter((group) => group.type === 'unit').map((group) => ({ ...group, order: null })) };
  return { army, world };
}

const params = { fillThresholdPercent: 70 };
const withCapacity = (counts, extra = {}) => ({ capacity: { small_arms: 100, tanks: 10 }, counts, ...extra });

test('popuna: vojska bez jedinica koje se mogu popuniti', () => {
  const { army } = setup([unit(10, 'infantry', 1, GROUND, { capacity: null })]);
  assert.match(explainRefill(army, params)[0], /nema jedinica/);
});

test('popuna: sve jedinice iznad praga', () => {
  const { army } = setup([unit(10, 'infantry', 1, GROUND, withCapacity({ small_arms: 95, tanks: 10 }))]);
  assert.deepEqual(explainRefill(army, params), ['Sve jedinice su iznad praga popune (70%).']);
});

test('popuna: Rezerva nema kategorije koje fale', () => {
  const { army } = setup([unit(10, 'armored', 1, GROUND, withCapacity({ small_arms: 95, tanks: 2 }))]);
  assert.deepEqual(explainRefill(army, params), ['Rezerva nema kategorija koje fale: tanks.']);
});

test('reorganizacija: RV i PVO jedinica sama u svom tipu', () => {
  const { army, world } = setup([unit(10, 'aviation', cellOf(5, 5), AIR)]);
  const notes = explainHierarchy(army, world, { group: true }, planHierarchy(army, world));
  assert.deepEqual(notes.length, 1);
  assert.match(notes[0], /^RV i PVO: avioni i helikopteri 1\/2 jedinice za puk\.$/);
});

test('reorganizacija: kopnena vojska bez brigada ima 1/2 manevarskih', () => {
  const { army, world } = setup([unit(10, 'infantry', cellOf(5, 5))]);
  assert.deepEqual(explainHierarchy(army, world, { group: true }, []), ['Kopnena vojska: 1/2 manevarskih jedinica za brigadu.']);
});

test('reorganizacija: dvije manevarske jedinice predaleko za radijus brigade', () => {
  const { army, world } = setup([unit(10, 'infantry', cellOf(1, 1)), unit(11, 'infantry', cellOf(110, 55))]);
  const notes = explainHierarchy(army, world, { group: true, brigadeKm: 10 }, []);
  assert.match(notes[0], /predaleko jedna od druge za radijus brigade/);
});

test('reorganizacija: pune brigade i jedinica koja ceka partnera', () => {
  const full = { id: 20, parentId: GROUND, type: 'holding', isDefault: false, name: 'B', zone: 'active' };
  const members = [21, 22, 23, 24].map((id) => unit(id, 'infantry', cellOf(5, 5), 20));
  const { army, world } = setup([full, ...members, unit(30, 'infantry', cellOf(100, 50))]);
  assert.deepEqual(explainHierarchy(army, world, { group: true }, []), ['Kopnena vojska: brigade pune (1); 1 jedinica čeka partnera za novu brigadu.']);
});

test('reorganizacija: grupisanje iskljuceno i vec sredjena struktura', () => {
  const { army, world } = setup([unit(10, 'infantry', cellOf(5, 5))]);
  assert.deepEqual(explainHierarchy(army, world, { group: false }, []), ['Grupisanje je isključeno.']);
  const empty = setup([]);
  assert.match(explainHierarchy(empty.army, empty.world, { group: true }, [])[0], /^Struktura je već sređena/);
});

test('reorganizacija: jedinice iz planiranih radnji se ne prijavljuju kao slobodne', () => {
  const { army, world } = setup([unit(10, 'infantry', cellOf(5, 5)), unit(11, 'infantry', cellOf(6, 5))]);
  const actions = planHierarchy(army, world);
  assert.equal(actions.length, 1);
  assert.deepEqual(explainHierarchy(army, world, { group: true }, actions), []);
});
