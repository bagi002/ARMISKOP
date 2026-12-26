import assert from 'node:assert/strict';
import test from 'node:test';
import { createCellAccess } from '../../../shared/movement/territoryAccess.js';
import { normalizePeacekeepingMission } from '../../../shared/un/peacekeepingPolicy.js';
import { normalizeResolutionPayload } from '../../src/services/simulationUnResolutionValidation.js';
import { resolveUnResolutionLifecycleState } from '../../src/repositories/simulationUnResolutionLifecycleState.js';

const base = { title: 'Mirovna', description: 'Obrazlozenje.', proposerStateId: 2 };

test('odredba mirovne misije ulazi u payload rezolucije (REQ-SW-554)', () => {
  const payload = normalizeResolutionPayload({
    ...base,
    peacekeepingMission: { durationTurns: 16 }
  });
  assert.deepEqual(payload.peacekeepingMission, { durationTurns: 16 });
  assert.equal(payload.warMandate, null);
  assert.throws(
    () => normalizeResolutionPayload({ ...base, peacekeepingMission: { durationTurns: 99 } }),
    /1 do 60/
  );
});

test('usvojena mirovna misija drzi rezoluciju na snazi', () => {
  const adopted = { status: 'adopted', resolution_type: 'policy', is_revoked: 0, peacekeeping_duration_turns: 12 };
  const state = resolveUnResolutionLifecycleState(adopted, []);
  assert.equal(state.isEnforced, true);
  assert.ok(state.provisionTypes.includes('peacekeeping'));
});

test('UN freeMap smije na bilo koju drzanu celiju (REQ-SW-555)', () => {
  const holderByCell = new Map([[1, 10], [2, 20], [3, 30]]);
  const relations = {
    enemies: {},
    allies: {},
    ownStates: { 99: [99] },
    passage: {},
    freeMapStates: [99]
  };
  const isAllowed = createCellAccess(holderByCell, relations, 99);
  assert.equal(isAllowed(1), true);
  assert.equal(isAllowed(2), true);
  assert.equal(isAllowed(3), true);
  assert.equal(isAllowed(4), false);
});

test('normalizePeacekeepingMission null kada iskljuceno', () => {
  assert.equal(normalizePeacekeepingMission(null), null);
  assert.equal(normalizePeacekeepingMission({ enabled: false }), null);
  assert.deepEqual(normalizePeacekeepingMission({ enabled: true, durationTurns: 8 }), { durationTurns: 8 });
});
