import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld } from '../helpers/unificationTestHarness.js';

const { replaceStateGoals } = await import('../../src/repositories/government/nationalGoalRepository.js');
const { loadPremierWorld } = await import('../../src/services/premier/premierWorldService.js');
const { computeTargetTensions } = await import('../../src/services/premier/warTensionService.js');

test('Cilj ujedinjenja blago smanjuje napetost prema konfederaciji i njenoj clanici', async () => {
  const { simulationId, id } = await createWorld();
  const world = {
    ...await loadPremierWorld(simulationId, id.A),
    neighborsOf: () => new Set([id.K, id.M, id.C]),
    relationOf: () => -100
  };
  const tensions = async () => new Map((await computeTargetTensions(world, 0, 'militaristic'))
    .map((entry) => [entry.targetId, entry.tension]));
  const before = await tensions();

  await replaceStateGoals(simulationId, id.A, [{
    kind: 'unify_with', priority: 1,
    params: { targetStateId: id.M, hostConfederationId: id.K, avoidStateIds: [id.M] }
  }]);
  const after = await tensions();

  for (const targetId of [id.K, id.M]) {
    assert.equal(after.get(targetId).value, before.get(targetId).value - 8);
    assert.deepEqual(after.get(targetId).parts.find((part) => part.label === 'diplomatska procjena'), {
      label: 'diplomatska procjena', value: -8
    });
  }
  assert.deepEqual(after.get(id.C), before.get(id.C));
});
