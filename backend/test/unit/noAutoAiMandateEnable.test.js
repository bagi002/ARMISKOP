import assert from 'node:assert/strict';
import test from 'node:test';
import { planMinisterTuning } from '../../../shared/government/index.js';
import { defaultDefenseParams } from '../../../shared/military/index.js';
import { planEnableGenerals } from '../../../shared/military/defenseArmyPlanner.js';

test('premijer ne pali iskljucene opcije ministara (REQ-SW-566)', () => {
  const posts = [{
    post: 'foreign',
    options: [
      { key: 'foreign.un', label: 'UN', enabled: false, params: {}, needsConfirmation: false },
      { key: 'foreign.treaties', label: 'Sporazumi', enabled: true, params: {}, needsConfirmation: false, directiveMinistry: null }
    ]
  }];
  const { actions } = planMinisterTuning(
    { posts, profile: 'balanced' },
    { enableOptions: true, tuneByProfile: true }
  );
  assert.equal(actions.some((action) => action.optionKey === 'foreign.un' || action.enabled === true), false);
});

test('defense.generals podrazumijevano pali generale na novim vojskama (REQ-SW-637)', () => {
  const params = defaultDefenseParams('defense.generals');
  assert.equal(params.enableGenerals, true);
  const world = { armies: [{ armyId: 1, name: 'V1', generalTouched: false }] };
  assert.equal(planEnableGenerals(world, params).length, 1);
  assert.deepEqual(planEnableGenerals(world, { ...params, enableGenerals: false }), []);
});
