import { buildLedgerBreakdown, buildLedgerGroups, createLedgerIndex, groupLedgerRows, sumLedgerAmounts } from './stateLedgerPolicy.js';

// Kategorije rashoda drzave po potezu (REQ-SW-262); kljucevi su stabilni jer se cuvaju u bazi.
const STATE_EXPENSE_CATEGORIES = Object.freeze([
  { key: 'weapon_procurement', label: 'Nabavka naoružanja (ugovori)', group: 'military' },
  { key: 'weapon_purchase', label: 'Kupovina naoružanja od država', group: 'military' },
  { key: 'weapon_modernization', label: 'Modernizacija naoružanja', group: 'military' },
  { key: 'army_upkeep', label: 'Održavanje naoružanja', group: 'military' },
  { key: 'soldier_salary', label: 'Plate vojnika', group: 'military' },
  { key: 'air_base_construction', label: 'Izgradnja vazduhoplovnih baza', group: 'military' },
  { key: 'air_base_upkeep', label: 'Održavanje vazduhoplovnih baza', group: 'military' },
  { key: 'infrastructure_investment', label: 'Ulaganje u infrastrukturu', group: 'development' },
  { key: 'factory_investment', label: 'Fabrike (izgradnja i ulaganja)', group: 'development' },
  { key: 'development_company_investment', label: 'Razvojne kompanije (gradnja i ulaganja)', group: 'development' },
  { key: 'university_investment', label: 'Univerziteti (izgradnja i ulaganja)', group: 'development' },
  { key: 'university_upkeep', label: 'Održavanje univerziteta', group: 'development' },
  { key: 'science_center_investment', label: 'Naučni centri (izgradnja i ulaganja)', group: 'development' },
  { key: 'science_equipment', label: 'Oprema istraživača', group: 'development' },
  { key: 'un_tax', label: 'UN taksa', group: 'un' },
  { key: 'un_fine', label: 'UN kazne', group: 'un' },
  { key: 'un_contribution', label: 'Dobrovoljne uplate UN', group: 'un' },
  { key: 'imf_loan_repayment', label: 'Otplata MMF kredita', group: 'debt' },
  { key: 'state_credit_repayment', label: 'Otplata kredita državama', group: 'debt' },
  { key: 'budget_transfer', label: 'Transferi i krediti drugim državama', group: 'foreign' },
  { key: 'embassy_investment', label: 'Ambasade (gradnja i ulaganja)', group: 'foreign' },
  { key: 'kin_birth_investment', label: 'Rast nacije u tuđim gradovima', group: 'foreign' },
  { key: 'confederation_contribution', label: 'Doprinos konfederaciji', group: 'foreign' },
  { key: 'war_reparations', label: 'Ratne reparacije', group: 'foreign' },
  { key: 'peace_tribute', label: 'Danak iz mirovnog sporazuma', group: 'foreign' },
  { key: 'peace_payment', label: 'Jednokratne isplate iz mira', group: 'foreign' }
]);

// Grupe za krug rashoda (REQ-SW-263).
const STATE_EXPENSE_GROUPS = Object.freeze([
  { key: 'military', label: 'Vojska' },
  { key: 'development', label: 'Razvoj' },
  { key: 'debt', label: 'Otplata dugova' },
  { key: 'foreign', label: 'Spoljne obaveze' },
  { key: 'un', label: 'UN' }
]);

const STATE_EXPENSE = Object.freeze(Object.fromEntries(
  STATE_EXPENSE_CATEGORIES.map((category) => [category.key.toUpperCase(), category.key])
));

const CATEGORY_BY_KEY = createLedgerIndex(STATE_EXPENSE_CATEGORIES);

function isStateExpenseCategory(key) {
  return CATEGORY_BY_KEY.has(key);
}

function resolveStateExpenseLabel(key) {
  return CATEGORY_BY_KEY.get(key)?.label ?? key;
}

function buildStateExpenseBreakdown(amounts = {}, previousAmounts = null) {
  return buildLedgerBreakdown(CATEGORY_BY_KEY, amounts, previousAmounts);
}

function buildStateExpenseGroups(categories) {
  return buildLedgerGroups(STATE_EXPENSE_GROUPS, categories);
}

export {
  STATE_EXPENSE,
  STATE_EXPENSE_CATEGORIES,
  STATE_EXPENSE_GROUPS,
  buildStateExpenseBreakdown,
  buildStateExpenseGroups,
  groupLedgerRows as groupStateExpenseRows,
  isStateExpenseCategory,
  resolveStateExpenseLabel,
  sumLedgerAmounts as sumStateExpenseAmounts
};
