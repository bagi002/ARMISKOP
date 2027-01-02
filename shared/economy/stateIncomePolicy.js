import { buildLedgerBreakdown, buildLedgerGroups, createLedgerIndex } from './stateLedgerPolicy.js';

// Kategorije prihoda drzave po potezu (REQ-SW-265); kljucevi su stabilni jer se cuvaju u bazi.
const STATE_INCOME_CATEGORIES = Object.freeze([
  { key: 'territory_income', label: 'Teritorija', group: 'regular' },
  { key: 'city_tax', label: 'Porez gradova', group: 'regular' },
  { key: 'factory_profit', label: 'Profit fabrika', group: 'regular' },
  { key: 'development_company_income', label: 'Prihod razvojnih kompanija', group: 'regular' },
  { key: 'diaspora_tax', label: 'Porez dijaspore', group: 'regular' },
  { key: 'confederation_contribution', label: 'Doprinosi članica konfederacije', group: 'regular' },
  { key: 'budget_transfer', label: 'Transferi od drugih država', group: 'foreign' },
  { key: 'state_credit_repayment', label: 'Naplata datih kredita', group: 'foreign' },
  { key: 'war_reparations', label: 'Primljene ratne reparacije', group: 'foreign' },
  { key: 'peace_tribute', label: 'Primljeni danak iz mira', group: 'foreign' },
  { key: 'peace_payment', label: 'Jednokratne isplate iz mira', group: 'foreign' },
  { key: 'weapon_sale', label: 'Prodaja naoružanja državama', group: 'foreign' },
  { key: 'state_credit_received', label: 'Primljeni krediti država', group: 'loans' },
  { key: 'imf_loan_received', label: 'Isplata MMF kredita', group: 'loans' },
  { key: 'un_aid', label: 'Ekonomska pomoć UN', group: 'loans' },
  { key: 'procurement_penalty', label: 'Penali firmi za kašnjenje', group: 'other' },
  { key: 'procurement_refund', label: 'Povrat novca pri otkazu ugovora', group: 'other' }
]);

const STATE_INCOME_GROUPS = Object.freeze([
  { key: 'regular', label: 'Redovni prihodi' },
  { key: 'foreign', label: 'Od drugih država' },
  { key: 'loans', label: 'Krediti i pomoć' },
  { key: 'other', label: 'Ostalo' }
]);

const STATE_INCOME = Object.freeze(Object.fromEntries(
  STATE_INCOME_CATEGORIES.map((category) => [category.key.toUpperCase(), category.key])
));

const CATEGORY_BY_KEY = createLedgerIndex(STATE_INCOME_CATEGORIES);

function isStateIncomeCategory(key) {
  return CATEGORY_BY_KEY.has(key);
}

function resolveStateIncomeLabel(key) {
  return CATEGORY_BY_KEY.get(key)?.label ?? key;
}

// Redovni prihodi poteza iz bruto prihoda (resolveStateTurnIncomes) po kategorijama.
function resolveRegularIncomeAmounts(entry) {
  if (!entry) return {};
  const amounts = {
    [STATE_INCOME.TERRITORY_INCOME]: entry.territoryIncome,
    [STATE_INCOME.CITY_TAX]: entry.taxIncome,
    [STATE_INCOME.FACTORY_PROFIT]: entry.factoryIncome,
    [STATE_INCOME.DEVELOPMENT_COMPANY_INCOME]: entry.developmentIncome,
    [STATE_INCOME.DIASPORA_TAX]: entry.diasporaIncome,
    [STATE_INCOME.CONFEDERATION_CONTRIBUTION]: entry.confederationIncome
  };
  return Object.fromEntries(Object.entries(amounts).filter(([, amount]) => Number(amount) > 0).map(([key, amount]) => [key, Number(amount)]));
}

function buildStateIncomeBreakdown(amounts = {}, previousAmounts = null) {
  return buildLedgerBreakdown(CATEGORY_BY_KEY, amounts, previousAmounts);
}

function buildStateIncomeGroups(categories) {
  return buildLedgerGroups(STATE_INCOME_GROUPS, categories);
}

export {
  STATE_INCOME,
  STATE_INCOME_CATEGORIES,
  STATE_INCOME_GROUPS,
  buildStateIncomeBreakdown,
  buildStateIncomeGroups,
  isStateIncomeCategory,
  resolveRegularIncomeAmounts,
  resolveStateIncomeLabel
};
