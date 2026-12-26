import test from 'node:test';
import assert from 'node:assert/strict';
import { planUnMandateGoals } from '../../../shared/military/index.js';
import { normalizeWarMandate } from '../../src/services/simulationUnMeasureValidation.js';

// REQ-SW-552 / REQ-SW-556: UN ciljevi iz mandata i tipa misije.
const wars = [
  { warId: 10, name: 'Rat X', sides: { A: [1, 2], B: [3, 4] } },
  { warId: 11, name: 'Rat Y', sides: { A: [5], B: [6] } }
];

test('mandat strane A daje napade na sve na strani B (full_support)', () => {
  const plan = planUnMandateGoals([{ warId: 10, side: 'A', missionMode: 'full_support', resolutionNumber: 1001 }], wars);
  assert.deepEqual(plan.enemyIds, [3, 4]);
  assert.deepEqual(
    plan.goals.filter((goal) => goal.kind === 'attack_state').map((goal) => goal.params.targetStateId),
    [3, 4]
  );
  assert.ok(plan.goals.some((goal) => goal.kind === 'defend_state'));
});

test('restore_territory daje liberate saveznika bez napada', () => {
  const plan = planUnMandateGoals(
    [{ warId: 10, side: 'A', missionMode: 'restore_territory', resolutionNumber: 1002 }],
    wars
  );
  assert.deepEqual(plan.enemyIds, [3, 4]);
  assert.deepEqual(plan.allyIds, [1, 2]);
  assert.equal(plan.goals.filter((goal) => goal.kind === 'attack_state').length, 0);
  const liberate = plan.goals.find((goal) => goal.kind === 'liberate');
  assert.ok(liberate);
  assert.deepEqual(liberate.params.officialStateIds, [1, 2]);
});

test('defend_only daje odbranu granice bez napada i oslobadjanja', () => {
  const plan = planUnMandateGoals(
    [{ warId: 10, side: 'B', missionMode: 'defend_only', resolutionNumber: 1003 }],
    wars
  );
  assert.deepEqual(plan.enemyIds, [1, 2]);
  assert.equal(plan.goals.filter((goal) => goal.kind === 'attack_state' || goal.kind === 'liberate').length, 0);
  const border = plan.goals.find((goal) => goal.kind === 'defend_border');
  assert.deepEqual(border.params.protectedStateIds, [3, 4], 'tampon stoji na teritoriji branjene strane');
});

test('bez mandata nema neprijatelja ni napada', () => {
  const plan = planUnMandateGoals([], wars);
  assert.deepEqual(plan.enemyIds, []);
  assert.equal(plan.goals.filter((goal) => goal.kind === 'attack_state').length, 0);
  assert.ok(plan.notes.some((note) => note.includes('Nema važećeg mandata')));
});

test('mandat zanemaruje neaktivni rat', () => {
  const plan = planUnMandateGoals([{ warId: 99, side: 'A', resolutionNumber: 9 }], wars);
  assert.deepEqual(plan.enemyIds, []);
  assert.ok(plan.notes.some((note) => note.includes('nije aktivan')));
});

test('normalizeWarMandate cuva tip misije', () => {
  assert.deepEqual(
    normalizeWarMandate({ warId: 7, side: 'B', missionMode: 'restore_territory' }),
    { warId: 7, side: 'B', missionMode: 'restore_territory' }
  );
  assert.equal(normalizeWarMandate({ warId: 7, side: 'A' }).missionMode, 'defend_only', 'UN je podrazumijevano tampon (REQ-SW-782)');
});
