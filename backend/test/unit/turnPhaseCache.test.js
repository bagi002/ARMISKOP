import assert from 'node:assert/strict';
import test from 'node:test';
import { cachedInPhase, invalidatePhaseCache, withPhaseCache } from '../../src/repositories/cache/phaseCache.js';

test('phase cache dijeli vrijednost dok se ne invalidira (REQ-SW-476/562)', async () => {
  let loads = 0;
  const load = () => {
    loads += 1;
    return Promise.resolve({ n: loads });
  };
  await withPhaseCache(async () => {
    const first = await cachedInPhase('k', load);
    const second = await cachedInPhase('k', load);
    assert.equal(first.n, 1);
    assert.equal(second.n, 1);
    assert.equal(loads, 1);
    invalidatePhaseCache();
    const third = await cachedInPhase('k', load);
    assert.equal(third.n, 2);
    assert.equal(loads, 2);
  });
});

test('van withPhaseCache nema dijeljenja', async () => {
  let loads = 0;
  await cachedInPhase('outside', () => {
    loads += 1;
    return 1;
  });
  await cachedInPhase('outside', () => {
    loads += 1;
    return 2;
  });
  assert.equal(loads, 2);
});
