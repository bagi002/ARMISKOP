// Fiksne boje kategorija rashoda (SVG atribut stroke ne cita CSS promenljive), iste u krugu i legendi.
const EXPENSE_COLORS = Object.freeze({
  weapon_procurement: '#e06666',
  weapon_purchase: '#cc4125',
  weapon_modernization: '#f6b26b',
  army_upkeep: '#a61c00',
  soldier_salary: '#dd7e6b',
  infrastructure_investment: '#6fa8dc',
  factory_investment: '#57bb8a',
  university_investment: '#76a5af',
  development_company_investment: '#8e7cc3',
  university_upkeep: '#a4c2f4',
  science_center_investment: '#674ea7',
  science_equipment: '#d5a6bd',
  un_tax: '#3d85c6',
  un_fine: '#9900ff',
  un_contribution: '#8e7cc3',
  imf_loan_repayment: '#ffd966',
  state_credit_repayment: '#e69138',
  budget_transfer: '#c27ba0',
  confederation_contribution: '#b4a7d6',
  war_reparations: '#990000',
  peace_tribute: '#bf9000',
  peace_payment: '#ea9999'
});

const INCOME_COLORS = Object.freeze({
  territory_income: '#38761d',
  city_tax: '#57bb8a',
  factory_profit: '#93c47d',
  development_company_income: '#c9a0dc',
  diaspora_tax: '#b6d7a8',
  confederation_contribution: '#76a5af',
  budget_transfer: '#6fa8dc',
  state_credit_repayment: '#3d85c6',
  war_reparations: '#9fc5e8',
  peace_tribute: '#8e7cc3',
  peace_payment: '#b4a7d6',
  weapon_sale: '#45818e',
  state_credit_received: '#f6b26b',
  imf_loan_received: '#ffd966',
  un_aid: '#f9cb9c',
  procurement_penalty: '#c27ba0',
  procurement_refund: '#d5a6bd'
});

const FALLBACK_COLOR = '#999999';

function resolveIncomeColor(key) {
  return INCOME_COLORS[key] ?? FALLBACK_COLOR;
}

const GROUP_COLORS = Object.freeze({
  expense: { military: '#e06666', development: '#57bb8a', debt: '#ffd966', foreign: '#c27ba0', un: '#6fa8dc' },
  income: { regular: '#57bb8a', foreign: '#6fa8dc', loans: '#f6b26b', other: '#8e7cc3' }
});

const DEBT_STATUS_LABELS = Object.freeze({
  active: 'Otplaćuje se',
  proposed: 'Predlog u UN',
  completed: 'Otplaćeno',
  unfunded: 'Bez pokrića'
});

const DEBT_KIND_LABELS = Object.freeze({
  imf: 'MMF kredit',
  state_credit: 'Kredit države',
  reparation: 'Ratne reparacije'
});

function resolveExpenseColor(key) {
  return EXPENSE_COLORS[key] ?? FALLBACK_COLOR;
}

function resolveGroupColor(kind, key) {
  return GROUP_COLORS[kind]?.[key] ?? FALLBACK_COLOR;
}

function formatTurnLabel(turn) {
  return `Potez ${turn.turnNumber} (${String(turn.month).padStart(2, '0')}/${turn.year})`;
}

// Rast rashoda je nepovoljan (crveno), a rast prihoda povoljan (zeleno).
function resolveChangeTone(change, kind = 'expense') {
  if (change === null || change === undefined || Math.abs(change) < 0.5) return 'neutral';
  return (change > 0) === (kind === 'income') ? 'good' : 'bad';
}

function sumGroup(turn, group) {
  return (turn?.categories ?? []).filter((category) => category.group === group).reduce((sum, category) => sum + category.amount, 0);
}

export {
  DEBT_KIND_LABELS,
  DEBT_STATUS_LABELS,
  formatTurnLabel,
  resolveChangeTone,
  resolveExpenseColor,
  resolveGroupColor,
  resolveIncomeColor,
  sumGroup
};
