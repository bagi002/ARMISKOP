import test from 'node:test';
import assert from 'node:assert/strict';
import {
  federalizeCaptureChanges, resolveFederalCaptureTarget
} from '../../../shared/movement/index.js';

test('plijen clanice u ratu konfederacije ide na konfederaciju', () => {
  const confederationOf = new Map([[140, 137], [141, 137]]);
  const relations = { enemies: { 137: [139], 140: [139], 141: [139] }, allies: {}, ownStates: {}, passage: {} };
  assert.equal(
    resolveFederalCaptureTarget(140, 139, { confederationOf, relations }),
    137
  );
  assert.equal(
    resolveFederalCaptureTarget(137, 139, { confederationOf, relations }),
    137
  );
  assert.equal(
    resolveFederalCaptureTarget(140, 141, { confederationOf, relations }),
    140,
    'bez rata konfederacije sa from ostaje clanica'
  );
});

test('federalizeCaptureChanges preusmjerava dzepove sa clanice na konfederaciju', () => {
  const confederationOf = new Map([[140, 137]]);
  const relations = { enemies: { 137: [139], 140: [139] }, allies: {}, ownStates: {}, passage: {} };
  const changes = federalizeCaptureChanges(
    [{ cell: 10, from: 139, to: 140, city: false }],
    { confederationOf, relations }
  );
  assert.deepEqual(changes, [{ cell: 10, from: 139, to: 137, city: false }]);
});
