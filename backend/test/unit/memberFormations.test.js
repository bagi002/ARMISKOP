import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planArmyGoals } from '../../../shared/military/defenseGoalPlanner.js';
import {
  planFormationConsolidation, planMemberFormations, unlockedMemberFormations
} from '../../../shared/military/memberFormationPlanner.js';
import { normalizeScenarioMemberFormations } from '../../../shared/game/mapScenarioMemberFormations.js';

// Formacije clanice KF (REQ-SW-751), gasenje poslije izlaska (REQ-SW-752) i samo odbrana (REQ-SW-753).
const FORMATIONS = [
  { name: 'Specijalna policija MUP-a Hrvatske', minSoldierLimit: 1500 },
  { name: 'Zbor narodne garde', minSoldierLimit: 4000 }
];
const rules = (armyLimit, armyAllowed = true) => ({ armyAllowed, armyLimit });

test('formacije se otvaraju po limitu vojnika KF', () => {
  assert.deepEqual(unlockedMemberFormations(FORMATIONS, rules(800)), []);
  assert.deepEqual(unlockedMemberFormations(FORMATIONS, rules(2000)).map((entry) => entry.name), ['Specijalna policija MUP-a Hrvatske']);
  assert.equal(unlockedMemberFormations(FORMATIONS, rules(5000)).length, 2);
  assert.equal(unlockedMemberFormations(FORMATIONS, rules(null)).length, 2);
  assert.deepEqual(unlockedMemberFormations(FORMATIONS, rules(null, false)), []);
});

test('nova formacija tek uz osnovnu TO, jedna po potezu', () => {
  const args = { formations: FORMATIONS, rules: rules(5000), takenNames: [] };
  assert.deepEqual(planMemberFormations({ ...args, stateArmyNames: [] }), []);
  const first = planMemberFormations({ ...args, stateArmyNames: ['Teritorijalna odbrana SR Hrvatske'] });
  assert.deepEqual(first.map((action) => action.name), ['Specijalna policija MUP-a Hrvatske']);
  const second = planMemberFormations({ ...args, stateArmyNames: ['Teritorijalna odbrana SR Hrvatske', 'Specijalna policija MUP-a Hrvatske'] });
  assert.deepEqual(second.map((action) => action.name), ['Zbor narodne garde']);
});

test('validacija formacija u scenariju', () => {
  const known = new Set(['NR Hrvatska']);
  assert.match(normalizeScenarioMemberFormations({ X: [] }, known).error, /nepostojeću/);
  assert.match(normalizeScenarioMemberFormations({ 'NR Hrvatska': [{ name: 'ZNG', minSoldierLimit: -1 }] }, known).error, /minSoldierLimit/);
  assert.deepEqual(normalizeScenarioMemberFormations({ 'NR Hrvatska': [{ name: ' ZNG ' }] }, known).memberFormations,
    { 'NR Hrvatska': [{ name: 'ZNG', minSoldierLimit: 0 }] });
});

const unit = (id, name, extra = {}) => ({ id, name, parentName: 'KoV', zone: 'active', phase: null, engagedBattleId: null, ...extra });
const main = { armyId: 1, name: 'Hrvatska vojska', holdings: new Map([['KoV', 100]]), reserveGroupId: 101 };

test('gasenje: najvise dvije jedinice po potezu, pa rezerva, pa brisanje prazne formacije', () => {
  const zng = { armyId: 2, name: 'Zbor narodne garde', units: [unit(5, '1. brigada'), unit(6, '2. brigada'), unit(7, '3. brigada')],
    reserveStacks: [{ id: 9, quantity: 40 }], weaponCount: 500, openProcurement: 0, balance: 0 };
  const turn1 = planFormationConsolidation({ formations: [zng], main });
  assert.deepEqual(turn1.map((action) => [action.kind, action.groupId, action.targetParentGroupId]), [['merge_unit', 5, 100], ['merge_unit', 6, 100]]);

  const lastUnit = { ...zng, units: [unit(7, '3. brigada')] };
  assert.deepEqual(planFormationConsolidation({ formations: [lastUnit], main }).map((action) => action.kind), ['merge_unit', 'merge_reserve']);

  const empty = { ...zng, units: [], reserveStacks: [], weaponCount: 0, balance: 300 };
  const [remove] = planFormationConsolidation({ formations: [empty], main });
  assert.deepEqual([remove.kind, remove.armyId, remove.keeperArmyId, remove.balance], ['delete', 2, 1, 300]);
});

test('jedinica u borbi ostaje u formaciji dok se ne oslobodi', () => {
  const mup = { armyId: 3, name: 'Specijalna policija MUP-a Hrvatske', units: [unit(8, 'Bataljon', { engagedBattleId: 4 })],
    reserveStacks: [], weaponCount: 10, openProcurement: 0, balance: 0 };
  assert.deepEqual(planFormationConsolidation({ formations: [mup], main }), []);
});

test('formacija clanice samo brani granicu i ne sprema napad', () => {
  const COLS = 40;
  const grid = createHexGrid(COLS, 40);
  const cell = (col, row) => row * COLS + col;
  const params = { enableGenerals: true, attackWhenAggressor: true, maxTerritoryPercent: 30, reserveSharePercent: 20, liberate: true,
    counterAttack: true, counterAttackPercent: 150, prepareForWar: true };
  const world = {
    stateId: 1, grid, ownStates: new Set([1]), enemies: new Set([2]), aggressorAgainst: new Set([2]),
    stateNames: new Map([[2, 'Istok']]), cities: [{ id: 20, cell: cell(35, 20), holderStateId: 2, officialStateId: 2 }],
    warPlan: { targetId: 2, readyTurn: 9 }, armyPoints: new Map([[1, 300], [2, 100]]),
    armies: [{ armyId: 10, name: 'TO', baseCell: cell(5, 20), goals: [] }]
  };
  assert.equal(planArmyGoals(world, params).actions[0].goals[0].kind, 'attack_state');
  const kinds = planArmyGoals(world, { ...params, defensiveOnly: true }).actions[0].goals.map((goal) => goal.kind);
  assert.ok(!kinds.includes('attack_state') && !kinds.includes('prepare_attack'));
  assert.equal(kinds[0], 'defend_border');
});

test('Balkan 1950: pragovi formacija su dostizni u pregovorima sa JNA', async () => {
  const { resolveArmyCap } = await import('../../../shared/confederation/concessionPolicy.js');
  const { findMapTemplateByName } = await import('../../src/services/maps/mapCatalogService.js');
  const formations = Object.values(findMapTemplateByName('Balkan 1950').scenario.memberFormations).flat();
  assert.ok(formations.length > 0);
  formations.forEach((entry) => assert.ok(entry.minSoldierLimit <= resolveArmyCap(12000), entry.name));
});
