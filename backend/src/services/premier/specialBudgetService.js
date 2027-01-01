import { BUDGET_KEYS, STATE_BUDGET } from '../../../../shared/economy/index.js';
import { EMPTY_OFFER, EXILE_INFRASTRUCTURE_SHARE, buildOffer, planValueBudget } from '../../../../shared/government/index.js';

// Vlada u egzilu i ustanička vlada u ratu iz ustanka (REQ-SW-703, REQ-SW-761, REQ-SW-883): sve osim obaveza ide u vojsku, a
// vlada u egzilu dio daje za rast naše nacije u jurisdikciji (REQ-SW-707). Isti račun kao redovna vlada, ali ove ponude
// uvijek vrijede više od rezerve.
const SURE_VALUE = 20;

const sureOffer = (cost, what) => (cost > 0 ? buildOffer([{ cost, value: cost * SURE_VALUE, what }]) : EMPTY_OFFER);

function planSpecialBudget(base) {
  const income = Math.max(0, base.expectedIncome) * base.cycleTurns;
  const everything = income + BUDGET_KEYS.reduce((sum, key) => sum + Math.max(0, base.balances[key]), 0);
  const offers = Object.fromEntries(BUDGET_KEYS.map((key) => [key, EMPTY_OFFER]));
  offers[STATE_BUDGET.MILITARY] = sureOffer(everything, base.isExile ? 'gerila i priprema ustanka' : 'neposredna ratna opasnost');
  const priorities = {};
  if (base.isExile) {
    const growth = income * EXILE_INFRASTRUCTURE_SHARE;
    offers[STATE_BUDGET.INFRASTRUCTURE] = sureOffer(growth, 'rast naše nacije u gradovima jurisdikcije');
    priorities[STATE_BUDGET.INFRASTRUCTURE] = { need: growth, label: 'rast naše nacije u jurisdikciji' };
  }
  const plan = planValueBudget({ ...base, profile: 'balanced', shares: base.baseShares, offers, priorities, first: true });
  const who = base.isExile ? 'Vlada u egzilu: priliv ide u vojsku, a dio u rast naše nacije u jurisdikciji.' : 'Ustanička vlada: priliv ide u vojsku.';
  return { ...plan, notes: [who, ...plan.notes] };
}

export { planSpecialBudget };
