import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld } from '../helpers/unificationTestHarness.js';

const { listKinStandaloneStates } = await import('../../src/services/foreign/foreignKinStates.js');

test('Samo samostalna drzava iste nacionalnosti koja drzi teritoriju moze biti razlog za izlazak', async () => {
  const { simulationId, id } = await createWorld();
  const world = {
    simulationId,
    stateId: id.M,
    relationOf: () => 55,
    holderByCell: new Map([[1, id.C], [2, id.M]])
  };

  // A i B imaju istu nacionalnost kao M, ali u ovom stanju ne drze teritoriju.
  assert.deepEqual(await listKinStandaloneStates(world), []);

  world.holderByCell.set(3, id.B);
  assert.deepEqual(await listKinStandaloneStates(world), [{ stateId: id.B, name: 'B', relation: 55 }]);
});
