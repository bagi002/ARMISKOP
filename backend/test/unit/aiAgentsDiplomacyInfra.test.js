import assert from 'node:assert/strict';
import test from 'node:test';
import { decideConfederationJoin, planConfederation, planMinistry, MINISTRY_DIRECTIVES } from '../../../shared/government/index.js';

// REQ-SW-720: suverena drzava druge nacije ne ulazi u konfederaciju samo zbog dobrog odnosa (BALKANIKA: Rumunija u SFRJ).
test('konfederacija ne prima drzavu druge nacije samo po odnosu', () => {
  const params = { confederationRelation: 50 };
  assert.equal(decideConfederationJoin({ relation: 68, sameNation: false }, params).accept, false);
  assert.equal(decideConfederationJoin({ relation: 68, sameNation: true }, params).accept, true);
  assert.equal(decideConfederationJoin({ relation: 75, sameNation: false, applicantAtWar: true }, params).accept, true);
  assert.equal(decideConfederationJoin({ relation: 60, sameNation: false, applicantAtWar: true }, params).accept, false);
});

test('drzava ne trazi pristup konfederaciji druge nacije u miru', () => {
  const params = { joinConfederation: true, joinRelation: 60, contributionPercent: 10 };
  const candidates = [{ stateId: 1155, name: 'SFR Jugoslavija', relation: 68, sameNation: false }];
  assert.equal(planConfederation({ candidates }, params).action, null);
  assert.equal(planConfederation({ candidates, atWar: true }, params).action, 'join');
  assert.equal(planConfederation({ candidates: [{ ...candidates[0], sameNation: true }] }, params).action, 'join');
});

// REQ-SW-718: infrastruktura prvo tamo gdje rodjeni najvise vrijede (grad sa poslom), a ne samo najslabiji grad.
test('ministar infrastrukture prednost daje gradu sa poslom pred jednako slabim gradom bez posla', () => {
  const directive = { ...MINISTRY_DIRECTIVES.infrastructure.policy.defaultDirective(), enabled: true, maxPerCity: 0, budgetSharePercent: 100 };
  const city = (id, infrastructure, unemploymentPercent) => ({
    id, name: `Grad ${id}`, population: 20_000, infrastructure, unemploymentPercent, isOccupied: false, ownSharePercent: 100, costFactor: 1
  });
  const plan = planMinistry('infrastructure', { pot: 20_000, cities: [city(1, 30, 100), city(2, 32, 5)] }, directive);
  const raise = plan.actions.filter((action) => action.goal === 'raise_low');
  assert.equal(raise[0].cityId, 2);
});
