import assert from 'node:assert/strict';
import test from 'node:test';
import { BUDGET_KEYS } from '../../../shared/economy/index.js';
import {
  EMPTY_OFFER, buildOffer, planDefenseOffer, planValueBudget
} from '../../../shared/government/index.js';
import {
  buildArmyLimitRequest, isArmyLimitBlocking, resolveLimitStrength, resolvePreparationArmyNeed
} from '../../../shared/confederation/index.js';

const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
const offers = Object.fromEntries(BUDGET_KEYS.map((key) => [key, key === 'industry'
  ? buildOffer(Array.from({ length: 10 }, () => ({ cost: 10_000, value: 3_000, what: 'fabrika' }))) : EMPTY_OFFER]));
const plan = (obligationItems, foreign) => planValueBudget({
  cycleTurns: 4, expectedIncome: 25_000, profile: 'balanced', shares: zero, balances: zero,
  mandatoryNext: { ...zero, foreign }, obligationItems, offers, first: true
});

test('rezerva: doprinos konfederaciji teži četvrtinu, a dostupan novac i obaveze ostaju isti (#1213)', () => {
  const asOther = plan([{ key: 'un_dues', amount: 15_000 }], 15_000);
  const asContribution = plan([{ key: 'confederation_contribution', amount: 15_000 }], 15_000);
  assert.equal(asContribution.available, asOther.available);
  assert.ok(asContribution.reserve < asOther.reserve, `${asContribution.reserve} < ${asOther.reserve}`);
  assert.ok(asContribution.amounts.industry > asOther.amounts.industry);
  assert.deepEqual(plan(undefined, 15_000), asOther, 'država bez doprinosa ostaje kako je bila');
});

const federal = 20_000;
const goalWith = (excludedAllied, level = 0.8) => planDefenseOffer({
  env: {
    neighbors: [], own: 500, allied: federal,
    rivals: [{ id: 9, name: 'KF', strength: federal, rivalry: level, internal: true, ...(excludedAllied ? { excludedAllied } : {}) }]
  },
  income: 500_000, cycleTurns: 4, budget: 2_000_000
});

test('savezna vojska nije naša snaga prema KF kao suparniku (#1213)', () => {
  assert.ok(goalWith(federal).goal.ease < goalWith(0).goal.ease, 'cilj se ne računa ispunjenim tuđom vojskom');
  assert.equal(goalWith(federal).goal.excluded, federal);
});

test('limit ograničava ponudu vojske i javlja kad smeta (#1213)', () => {
  const rules = { armyLimit: 800, armyAllowed: true };
  assert.equal(resolveLimitStrength(rules, {}), 1600);
  assert.equal(resolveLimitStrength(rules, { points: 900, soldiers: 800 }), 900);
  assert.equal(resolveLimitStrength({ armyLimit: null }, {}), null);
  assert.equal(isArmyLimitBlocking({ limitStrength: 1600, neededStrength: 8000 }), true);
  assert.equal(isArmyLimitBlocking({ limitStrength: null, weaponRoom: { tanks: 0 } }), true);
  assert.equal(isArmyLimitBlocking({ limitStrength: null, neededStrength: 8000 }), false);
  const full = planDefenseOffer({
    env: { neighbors: [], own: 900, allied: 0, rivals: [{ id: 9, name: 'KF', strength: federal, rivalry: 1 }] },
    income: 500_000, cycleTurns: 4, budget: 2_000_000, maxStrength: 900
  });
  assert.equal(full.offer.spend.at(-1), 0, 'popunjen limit: nema novih ulaganja');
});

test('novac pripreme raste sa jačinom, staje na limitu i ne gomila se (#1213)', () => {
  const need = (level, extra = {}) => resolvePreparationArmyNeed({ level, share: 0.15, incomeCycle: 1_000_000, ...extra });
  assert.equal(need(0), 0);
  assert.ok(need(0.2) < need(0.6) && need(0.6) < need(1));
  assert.equal(need(1, { room: 40_000 }), 40_000);
  assert.equal(need(1, { unspent: 200_000 }), 0);
});

test('zahtjev za limit traži samo vojsku i naoružanje (#1213)', () => {
  const { rules } = buildArmyLimitRequest({ armyAllowed: true, armyLimit: 800, unAllowed: false }, 'hard');
  assert.equal(rules.armyLimit, null);
  assert.equal(rules.unAllowed, false);
  assert.equal(buildArmyLimitRequest({ armyAllowed: true, armyLimit: null }, 'hard').rules, null);
});
