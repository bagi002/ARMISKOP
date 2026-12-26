import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { describeRaceLag, planForceUnits, resolveArmsRace, resolveForceRatios, resolveForceTarget } from '../../../shared/military/index.js';
import { planArmyGoals } from '../../../shared/military/defenseGoalPlanner.js';

// Trka u naoruzanju po snazi, ljudstvu i kategorijama (REQ-SW-503).
function raceWorld() {
  const grid = createHexGrid(4, 1);
  return {
    stateId: 1, ownStates: new Set([1]), grid, holderByCell: new Map([[0, 1], [1, 1], [2, 5], [3, 5]]), relations: { allies: {} },
    confederationOf: new Map([[5, 9]]), cellCounts: new Map([[1, 2], [5, 2]]), stateArmyCount: 1,
    units: [
      { stateId: 1, strength: 1000, personnel: 300, categories: {} },
      ...Array.from({ length: 2 }, () => ({ stateId: 9, strength: 100, personnel: 1000, categories: { tanks: 20 } }))
    ]
  };
}

test('jaca po poenima, ali zaostaje po ljudstvu i tenkovima prema susjedu', () => {
  const race = new Map(resolveArmsRace(raceWorld()).map((entry) => [entry.key, entry]));
  assert.equal(race.get('strength').gap, 0);
  assert.equal(race.get('personnel').target, 1000);
  assert.equal(race.get('personnel').gap, 700);
  assert.equal(race.get('tanks').target, 20);
  assert.match(describeRaceLag([...race.values()]), /ljudstvo 300\/1000, tenkovi 0\/20/);
});

test('manjak jedinica dolazi iz ljudstva i kategorija i kada je snaga dovoljna', () => {
  const target = resolveForceTarget(raceWorld());
  assert.ok(target.missingUnits >= 2);
  assert.ok(target.armyMissingUnits >= 2);
});

test('plan sastava daje prednost rodu cija kategorija najvise zaostaje', () => {
  const groups = ['infantry', 'aviation', 'air_defense'].map((unitType, index) => ({ id: index + 1, type: 'unit', isDefault: false, unitType }));
  const picks = planForceUnits({ groups }, raceWorld());
  assert.equal(picks[0], 'armored');
  assert.ok(picks.includes('infantry'));
});

test('ministar napada samo kada je jaci i po poenima i po ljudstvu', () => {
  const grid = createHexGrid(40, 40);
  const world = {
    stateId: 1, grid, ownStates: new Set([1]), enemies: new Set([2]), aggressorAgainst: new Set(), stateNames: new Map([[2, 'Istok']]),
    cities: [{ id: 20, cell: 835, holderStateId: 2, officialStateId: 2 }], warPlan: null,
    armyPoints: new Map([[1, 300], [2, 100]]), armyPersonnel: new Map([[1, 500], [2, 1000]]),
    armies: [{ armyId: 10, name: 'Vojska 10', baseCell: 805, goals: [] }]
  };
  const ratios = resolveForceRatios(world);
  assert.equal(ratios.points, 3);
  assert.equal(ratios.personnel, 0.5);
  assert.equal(ratios.combined, 0.5);
  const params = { attackWhenAggressor: true, counterAttack: true, counterAttackPercent: 150, reserveSharePercent: 20, liberate: true, prepareForWar: true };
  const plan = planArmyGoals(world, params);
  assert.equal(plan.actions[0].goals[0].kind, 'defend_border');
  assert.match(plan.notes[0], /poeni 300%, ljudstvo 50%/);
});
