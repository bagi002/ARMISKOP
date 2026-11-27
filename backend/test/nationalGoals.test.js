import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOAL_LEAN,
  isGoalCompleted,
  preferDefenseGoalKinds,
  resolveGoalBias
} from '../../shared/government/nationalGoalPolicy.js';
import { normalizeMapScenario } from '../../shared/game/mapScenario.js';
import { pickGrantTarget, pickUltimatumTarget, pickTreatyProposal } from '../../shared/government/foreignTreatyPolicy.js';
import { getMapTemplate } from '../src/services/maps/mapCatalogService.js';

test('normalize stateGoals: validacija i max 4', () => {
  const names = ['Srbija', 'Republika Srpska', 'BiH', 'Hrvatska'];
  const ok = normalizeMapScenario({
    stateGoals: {
      Srbija: [
        { kind: 'unify_with', priority: 1, params: { stateName: 'Republika Srpska' } },
        { kind: 'status_quo', priority: 2, params: {} }
      ]
    }
  }, names);
  assert.equal(ok.scenario.stateGoals.Srbija.length, 2);
  assert.equal(ok.scenario.stateGoals.Srbija[0].params.stateName, 'Republika Srpska');

  const bad = normalizeMapScenario({
    stateGoals: { Srbija: [{ kind: 'unify_with', priority: 1, params: { stateName: 'Narnija' } }] }
  }, names);
  assert.match(bad.error, /Narnija/);

  const tooMany = normalizeMapScenario({
    stateGoals: {
      Srbija: [1, 2, 3, 4, 5].map((priority) => ({ kind: 'status_quo', priority, params: {} }))
    }
  }, names);
  assert.match(tooMany.error, /najvise 4/);
});

test('bias: unify_with favorira RS i izbjegava agresiju na BiH', () => {
  const bias = resolveGoalBias([
    { kind: 'unify_with', priority: 1, params: { targetStateId: 10, avoidStateIds: [3] } },
    { kind: 'status_quo', priority: 2, params: {} }
  ]);
  assert.ok(bias.relationScoreBonus(10) > 0);
  assert.ok(bias.avoidAggressionIds.has(3));
  assert.ok(bias.aggressionPenalty(3) > 0);
  assert.equal(preferDefenseGoalKinds(bias, 'attack_state', 3) < 0, true);
  assert.ok(GOAL_LEAN > 0 && GOAL_LEAN <= 0.3);
});

test('bias: ultimatum i grant poštuju favor / avoid', () => {
  const bias = resolveGoalBias([
    { kind: 'unify_with', priority: 1, params: { targetStateId: 10, avoidStateIds: [3] } }
  ]);
  const grant = pickGrantTarget([
    { stateId: 2, relation: 25, points: 100 },
    { stateId: 10, relation: 25, points: 10 }
  ], { minRelation: 20, targetRelation: 80 }, bias);
  assert.equal(grant.stateId, 10);

  const ultimatum = pickUltimatumTarget([
    { stateId: 3, relation: -50, points: 5, sharesBorder: true },
    { stateId: 4, relation: -45, points: 5, sharesBorder: true }
  ], 100, { ultimatumMaxRelation: -20, ultimatumStrengthPercent: 100 }, bias);
  assert.equal(ultimatum.stateId, 4);
});

test('completion detectors', () => {
  assert.equal(isGoalCompleted({ kind: 'independence', params: {} }, { confederationId: null }), true);
  assert.equal(isGoalCompleted({ kind: 'independence', params: {} }, { confederationId: 1 }), false);
  assert.equal(isGoalCompleted({
    kind: 'control_cities', params: { cityIds: [1, 2] }
  }, { heldCityIds: new Set([1, 2]) }), true);
  assert.equal(isGoalCompleted({
    kind: 'form_state', params: { formedStateName: 'Herceg Bosna' }
  }, { stateNameKeys: new Set(['herceg bosna']) }), true);
  assert.equal(isGoalCompleted({
    kind: 'form_state', params: { formedStateName: 'Herceg Bosna' }
  }, { stateNameKeys: new Set(['bih']) }), false);
  assert.equal(isGoalCompleted({
    kind: 'alliance_with', params: { targetStateId: 9 }
  }, { alliedStateIds: new Set([9]) }), true);
  assert.equal(isGoalCompleted({ kind: 'status_quo', params: {} }, {}), false);
});

test('treaty pick favors alliance_with target', () => {
  const bias = resolveGoalBias([
    { kind: 'alliance_with', priority: 1, params: { targetStateId: 7 } }
  ]);
  const pick = pickTreatyProposal([
    { stateId: 5, name: 'A', relation: 80, blockedKinds: new Set(), sharesBorder: false, sharedEnemyCount: 0 },
    { stateId: 7, name: 'B', relation: 78, blockedKinds: new Set(), sharesBorder: false, sharedEnemyCount: 0 }
  ], {
    nonAggressionRelation: 20,
    tradeRelation: 30,
    passageRelation: 50,
    allianceRelation: 75,
    acceptMargin: 10
  }, bias);
  assert.equal(pick.stateId, 7);
});

test('Balkan 1997/1960 template stateGoals se normalizuju', () => {
  for (const id of ['balkan-1997', 'balkan-1960']) {
    const { template } = getMapTemplate(id);
    assert.ok(template.scenario.stateGoals, id);
    assert.ok(Object.keys(template.scenario.stateGoals).length >= 5, id);
  }
  const rs = getMapTemplate('balkan-1997').template.scenario.stateGoals['Republika Srpska'];
  assert.equal(rs[0].kind, 'independence');
  const srbija = getMapTemplate('balkan-1997').template.scenario.stateGoals.Srbija;
  assert.equal(srbija[0].kind, 'unify_with');
  assert.equal(srbija[0].params.stateName, 'Republika Srpska');
  const hrvatska = getMapTemplate('balkan-1997').template.scenario.stateGoals.Hrvatska;
  assert.equal(hrvatska[0].kind, 'form_state');
  assert.equal(hrvatska[0].params.formedStateName, 'Herceg Bosna');
  assert.equal(hrvatska[0].params.hostStateName, 'BiH');
  assert.deepEqual(hrvatska[0].params.cityNames, ['Mostar']);
});
