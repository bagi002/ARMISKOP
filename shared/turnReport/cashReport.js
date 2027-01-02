// Kasa u izvještaju poteza (REQ-SW-1382): stavke su razlika knjige prihoda i rashoda prije i poslije obračuna,
// a ono što knjiga ne bilježi ide u „Ostalo“, pa je zbir redova uvijek jednak stvarnoj promjeni kase.
const INCOME_LABELS = Object.freeze({
  territory_income: 'Prihod od teritorije', city_tax: 'Porez gradova', factory_profit: 'Profit fabrika', development_company_income: 'Prihod razvojnih kompanija', diaspora_tax: 'Porez dijaspore',
  confederation_contribution: 'Doprinosi članica', budget_transfer: 'Novac od drugih država', state_credit_repayment: 'Naplata datih kredita',
  war_reparations: 'Primljene ratne reparacije', peace_tribute: 'Primljeni danak', peace_payment: 'Isplate iz mira', weapon_sale: 'Prodaja naoružanja',
  state_credit_received: 'Primljeni krediti', imf_loan_received: 'Kredit MMF-a', un_aid: 'Pomoć UN', procurement_penalty: 'Penali za kašnjenje isporuke',
  procurement_refund: 'Povrat za otkazane ugovore'
});
const EXPENSE_LABELS = Object.freeze({
  weapon_procurement: 'Rate ugovora o nabavci', weapon_purchase: 'Kupovina naoružanja od država', weapon_modernization: 'Modernizacija naoružanja',
  army_upkeep: 'Održavanje naoružanja', soldier_salary: 'Plate vojnika', air_base_construction: 'Gradnja vazdušnih baza', air_base_upkeep: 'Održavanje vazdušnih baza',
  infrastructure_investment: 'Infrastruktura', factory_investment: 'Fabrike', development_company_investment: 'Razvojne kompanije', university_investment: 'Univerziteti', university_upkeep: 'Održavanje univerziteta',
  science_center_investment: 'Naučni centri', science_equipment: 'Oprema istraživača',
  un_tax: 'Taksa UN', un_fine: 'Kazna UN', un_contribution: 'Uplata UN', imf_loan_repayment: 'Otplata MMF-u', state_credit_repayment: 'Otplata kredita',
  budget_transfer: 'Novac drugim državama', embassy_investment: 'Ambasade', kin_birth_investment: 'Rast nacije u tuđim gradovima',
  confederation_contribution: 'Doprinos konfederaciji', war_reparations: 'Ratne reparacije', peace_tribute: 'Danak', peace_payment: 'Isplate iz mira'
});
const OTHER_LABEL = 'Ostalo';

const amountOf = (source, key) => Number(source?.[key]) || 0;

function labelOf(kind, category) {
  return (kind === 'income' ? INCOME_LABELS : EXPENSE_LABELS)[category] ?? OTHER_LABEL;
}

// Cijeli brojevi čiji je zbir tačno `total`: ostatak dobijaju stavke kojima je zaokruživanje najviše uzelo.
function roundToTotal(values, total) {
  const rounded = values.map(Math.floor);
  const missing = total - rounded.reduce((sum, value) => sum + value, 0);
  values.map((value, index) => ({ index, rest: value - rounded[index] }))
    .sort((left, right) => right.rest - left.rest || left.index - right.index)
    .slice(0, Math.max(0, missing)).forEach(({ index }) => { rounded[index] += 1; });
  return rounded;
}

function kindRows(kind, before, after, announced) {
  const sign = kind === 'income' ? 1 : -1;
  return [...new Set([...Object.keys(after ?? {}), ...Object.keys(before ?? {}), ...Object.keys(announced ?? {})])].map((category) => ({
    key: `${kind}:${category}`, kind, category, label: labelOf(kind, category),
    exact: sign * (amountOf(after, category) - amountOf(before, category)),
    announced: announced ? sign * Math.round(amountOf(announced, category)) : null
  }));
}

// `ledger`: { income, expense } po kategorijama; `announced`: isto, iz procjene koju je igrač vidio prije poteza.
function buildCashReport({ budgetBefore, budgetAfter, ledgerBefore, ledgerAfter, announced }) {
  const change = Math.round(budgetAfter) - Math.round(budgetBefore);
  const listed = [
    ...kindRows('income', ledgerBefore?.income, ledgerAfter?.income, announced?.income),
    ...kindRows('expense', ledgerBefore?.expense, ledgerAfter?.expense, announced?.expense)
  ].filter((row) => Math.abs(row.exact) >= 0.5 || row.announced);
  const rest = change - listed.reduce((sum, row) => sum + row.exact, 0);
  // Zaokruživanje dva stanja kase može dati najviše jedan EUR razlike; sve preko toga je stvarna promjena.
  const rows = Math.abs(rest) >= (listed.length ? 1.5 : 1)
    ? [...listed, { key: 'other', kind: 'other', category: null, label: OTHER_LABEL, exact: rest, announced: null }] : listed;
  const spread = rows.map((row, index) => row.exact + (index === 0 && rows === listed ? rest : 0));
  const amounts = roundToTotal(spread, change);
  return {
    before: Math.round(budgetBefore), after: Math.round(budgetAfter), change,
    announcedAfter: announced ? Math.round(announced.after) : null,
    rows: rows.map(({ exact, ...row }, index) => ({ ...row, amount: amounts[index] }))
      .sort((left, right) => (left.key === 'other') - (right.key === 'other') || right.amount - left.amount)
  };
}

// Šta je igrač potrošio tokom poteza, prije obračuna: zato je kasa ušla u obračun manja.
function buildSpentRows(expense) {
  return Object.entries(expense ?? {}).map(([category, amount]) => ({ category, label: labelOf('expense', category), amount: Math.round(Number(amount) || 0) }))
    .filter((row) => row.amount > 0).sort((left, right) => right.amount - left.amount);
}

export { EXPENSE_LABELS, INCOME_LABELS, OTHER_LABEL, buildCashReport, buildSpentRows, roundToTotal };
