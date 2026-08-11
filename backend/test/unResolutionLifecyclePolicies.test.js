import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveUnResolutionLifecycleState } from '../src/repositories/simulationUnResolutionReadRepository.js';
import { normalizeResolutionPayload } from '../src/services/simulationUnResolutionValidation.js';

test('rezolucija o ukidanju nema trajne mere', () => {
  const payload = normalizeResolutionPayload({
    title: 'Ukidanje embarga',
    description: 'Prethodna odluka vise nije potrebna.',
    proposerStateId: 2,
    resolutionType: 'repeal',
    repealsResolutionId: 11,
    rules: []
  });

  assert.equal(payload.resolutionType, 'repeal');
  assert.equal(payload.storageResolutionType, 'repeal');
  assert.equal(payload.repealsResolutionId, 11);
  assert.equal(payload.replacesResolutionId, null);
  assert.deepEqual(payload.rules, []);
  assert.equal(payload.targetScope, 'global');
  assert.equal(payload.targetStateId, null);
});

test('zamenska rezolucija cuva kompletan novi skup trajnih mera', () => {
  const payload = normalizeResolutionPayload({
    title: 'Nova pravila embarga',
    description: 'Nova rezolucija u celosti zamenjuje prethodnu.',
    proposerStateId: 2,
    resolutionType: 'replacement',
    replacesResolutionId: 11,
    targetScope: 'global',
    rules: [{ kind: 'restriction', type: 'market_embargo' }]
  });

  assert.equal(payload.resolutionType, 'replacement');
  assert.equal(payload.storageResolutionType, 'policy');
  assert.equal(payload.repealsResolutionId, null);
  assert.equal(payload.replacesResolutionId, 11);
  assert.deepEqual(payload.rules, [
    { kind: 'restriction', type: 'market_embargo', category: null, amount: null }
  ]);
});

test('zamenska rezolucija mora referencirati postojecu rezoluciju', () => {
  assert.throws(
    () =>
      normalizeResolutionPayload({
        title: 'Nepotpuna zamena',
        description: 'Nedostaje rezolucija koja se menja.',
        proposerStateId: 2,
        resolutionType: 'replacement',
        rules: [{ kind: 'restriction', type: 'market_embargo' }]
      }),
    /Rezolucija koja se menja mora biti pozitivan ceo broj/
  );
});

test('rezolucija o ukidanju odbija trajne mere', () => {
  assert.throws(
    () =>
      normalizeResolutionPayload({
        title: 'Neispravno ukidanje',
        description: 'Ukidanje ne sme istovremeno uvoditi mere.',
        proposerStateId: 2,
        resolutionType: 'repeal',
        repealsResolutionId: 11,
        rules: [{ kind: 'restriction', type: 'market_embargo' }]
      }),
    /ne moze sadrzati trajne mere/
  );
});

test('samo usvojena nepovucena policy rezolucija sa merama je na snazi', () => {
  const permanentRule = [{ kind: 'restriction', type: 'market_embargo' }];

  assert.equal(
    resolveUnResolutionLifecycleState(
      { status: 'adopted', resolution_type: 'policy', is_revoked: 0 },
      permanentRule
    ).isEnforced,
    true
  );
  assert.equal(
    resolveUnResolutionLifecycleState(
      { status: 'adopted', resolution_type: 'repeal', is_revoked: 0 },
      []
    ).isEnforced,
    false
  );
  assert.equal(
    resolveUnResolutionLifecycleState(
      { status: 'adopted', resolution_type: 'policy', is_revoked: 0 },
      []
    ).isEnforced,
    false
  );
  assert.equal(
    resolveUnResolutionLifecycleState(
      { status: 'adopted', resolution_type: 'policy', is_revoked: 1 },
      permanentRule
    ).isEnforced,
    false
  );
});

test('usvojena zamena je nova aktivna rezolucija sa trajnim merama', () => {
  const lifecycle = resolveUnResolutionLifecycleState(
    { status: 'adopted', resolution_type: 'policy', replaces_resolution_id: 11, is_revoked: 0 },
    [{ kind: 'limit', type: 'army_points_limit', amount: 6000 }]
  );

  assert.equal(lifecycle.resolutionType, 'replacement');
  assert.equal(lifecycle.hasPermanentEffects, true);
  assert.equal(lifecycle.isEnforced, true);
});
