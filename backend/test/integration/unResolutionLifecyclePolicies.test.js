import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveUnResolutionLifecycleState } from '../../src/repositories/simulationUnResolutionReadRepository.js';
import { normalizeResolutionPayload } from '../../src/services/simulationUnResolutionValidation.js';

const base = { title: 'Rezolucija', description: 'Obrazlozenje.', proposerStateId: 2 };
const embargo = [{ kind: 'restriction', type: 'market_embargo' }];

test('ukidanje navodi jednu ili vise rezolucija i nema odredbi', () => {
  const payload = normalizeResolutionPayload({ ...base, resolutionKind: 'repeal', supersedesResolutionIds: [11, 12] });

  assert.equal(payload.resolutionKind, 'repeal');
  assert.equal(payload.storageResolutionType, 'repeal');
  assert.deepEqual(payload.supersedesResolutionIds, [11, 12]);
  assert.deepEqual(payload.rules, []);
  assert.throws(
    () => normalizeResolutionPayload({ ...base, resolutionKind: 'repeal', supersedesResolutionIds: [11], rules: embargo }),
    /ne može sadržati odredbe/
  );
  assert.throws(() => normalizeResolutionPayload({ ...base, resolutionKind: 'repeal' }), /bar jednu rezoluciju koja se ukida/);
});

test('izmena navodi rezolucije koje menja i nosi kompletan novi skup odredbi', () => {
  const payload = normalizeResolutionPayload({
    ...base, resolutionKind: 'amendment', supersedesResolutionIds: [11, 14], targetScope: 'global', rules: embargo
  });

  assert.equal(payload.resolutionKind, 'amendment');
  assert.equal(payload.storageResolutionType, 'policy');
  assert.deepEqual(payload.supersedesResolutionIds, [11, 14]);
  assert.deepEqual(payload.rules, [
    { kind: 'restriction', type: 'market_embargo', category: null, amount: null, targetScope: 'global', targetStateId: null }
  ]);
  assert.throws(
    () => normalizeResolutionPayload({ ...base, resolutionKind: 'amendment', rules: embargo }),
    /bar jednu rezoluciju koja se mijenja/
  );
  assert.throws(
    () => normalizeResolutionPayload({ ...base, resolutionKind: 'amendment', supersedesResolutionIds: [11, 11], rules: embargo }),
    /više puta/
  );
});

test('nova rezolucija spaja pravila, vise mera i mandat UN vojske', () => {
  const payload = normalizeResolutionPayload({
    ...base,
    rules: [{ kind: 'restriction', type: 'un_tax', amount: 3 }],
    measures: [
      { measureType: 'economic_aid', stateIds: [3], amountPerState: 1000, installmentCount: 2 },
      { measureType: 'war_neutrality', stateIds: [4], warId: 7 }
    ],
    warMandate: { warId: 7, side: 'B' }
  });

  assert.equal(payload.resolutionKind, 'new');
  assert.equal(payload.rules.length, 1);
  assert.deepEqual(payload.measures.map((measure) => measure.measureType), ['economic_aid', 'war_neutrality']);
  assert.deepEqual(payload.warMandate, { warId: 7, side: 'B', missionMode: 'defend_only' });
  assert.throws(() => normalizeResolutionPayload({ ...base, warMandate: { warId: 7, side: 'C' } }), /mora biti "A" ili "B"/);
  assert.throws(() => normalizeResolutionPayload({ ...base, supersedesResolutionIds: [5], rules: embargo }), /Nova rezolucija ne mijenja/);
  assert.throws(() => normalizeResolutionPayload({ ...base }), /bar jednu odredbu/);
});

test('raniji cilj rezolucije se prenosi na pravila bez sopstvenog cilja', () => {
  const withRules = normalizeResolutionPayload({ ...base, targetScope: 'state', targetStateId: 3, rules: embargo });
  assert.equal(withRules.rules[0].targetScope, 'state');
  assert.equal(withRules.rules[0].targetStateId, 3);
});

test('rezolucija je na snazi dok vazi bar jedna odredba', () => {
  const adopted = { status: 'adopted', resolution_type: 'policy', is_revoked: 0 };

  assert.equal(resolveUnResolutionLifecycleState(adopted, embargo).isEnforced, true);
  assert.equal(resolveUnResolutionLifecycleState({ ...adopted, resolution_type: 'repeal' }, []).isEnforced, false);
  assert.equal(resolveUnResolutionLifecycleState(adopted, []).isEnforced, false);
  assert.equal(resolveUnResolutionLifecycleState({ ...adopted, is_revoked: 1 }, embargo).isEnforced, false);
  assert.equal(resolveUnResolutionLifecycleState(adopted, [], [{ measureType: 'economic_aid', isInForce: true }]).isEnforced, true);
  assert.equal(resolveUnResolutionLifecycleState(adopted, [], [{ measureType: 'economic_aid', isInForce: false }]).isEnforced, false);
});

test('vrsta i vrste odredbi izvode se iz veza i sadrzaja', () => {
  const adopted = { status: 'adopted', resolution_type: 'policy', is_revoked: 0, war_mandate_side: 'A', mandate_war_status: 'active' };
  const state = resolveUnResolutionLifecycleState(
    adopted,
    embargo,
    [{ measureType: 'economic_aid', isInForce: true }, { measureType: 'economic_aid', isInForce: true }],
    [{ resolutionId: 11 }]
  );

  assert.equal(state.resolutionKind, 'amendment');
  assert.deepEqual(state.provisionTypes, ['rules', 'economic_aid', 'war_mandate']);
  assert.equal(resolveUnResolutionLifecycleState({ ...adopted, mandate_war_status: 'completed' }, []).isEnforced, false);
  assert.equal(resolveUnResolutionLifecycleState({ status: 'adopted', resolution_type: 'policy' }, embargo).resolutionKind, 'new');
});
