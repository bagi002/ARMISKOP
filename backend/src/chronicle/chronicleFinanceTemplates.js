import { formatMoney, formatPercent, stateLink } from './chronicleFormat.js';

// Sabloni vesti o kreditima, poklonima, trgovini oruzjem i ulaganjima drzava (REQ-SW-278, REQ-SW-279).
function creditDetails(p) {
  return [`Iznos: ${formatMoney(p.amount)}`, `Kamata: ${formatPercent(p.interestPercent)}`, `Broj rata: ${p.installments}`];
}

function investmentTemplates(subject, title) {
  return [
    (p) => ({
      title: `${title}: ${p.state.name}`,
      body: `${p.state.name} je u ovom potezu najviše uložila u ${subject}: ${formatMoney(p.amount)}.`,
      details: [`Uloženo: ${formatMoney(p.amount)}`, `Ukupno u svijetu: ${formatMoney(p.total)}`, `Broj država koje su ulagale: ${p.count}`]
    }),
    (p) => ({
      title: `${p.state.name} predvodi ulaganja u ${subject}`,
      body: `Najveće ulaganje poteza u ${subject} iznosi ${formatMoney(p.amount)}.`
    })
  ];
}

function tradeLines(p) {
  return [
    ...p.buyers.map((entry) => `Kupac ${entry.state.name}: ${formatMoney(entry.amount)}`),
    ...p.sellers.map((entry) => `Prodavac ${entry.state.name}: ${formatMoney(entry.amount)}`)
  ];
}

const financeTemplates = {
  state_credit: [
    (p) => ({ title: `${p.from.name} odobrava kredit državi ${p.to.name}`, body: `Kredit od ${formatMoney(p.amount)} vraća se u ${p.installments} rata uz kamatu ${formatPercent(p.interestPercent)}.`, details: creditDetails(p) }),
    (p) => ({ title: `${p.to.name} se zadužuje kod države ${p.from.name}`, body: `${p.to.name} je pozajmila ${formatMoney(p.amount)}; dug će otplaćivati ${p.installments} poteza.`, details: creditDetails(p) })
  ],
  state_grant: [
    (p) => ({ title: `${p.from.name} poklanja ${formatMoney(p.amount)} državi ${p.to.name}`, body: 'Bespovratna pomoć je uplaćena direktno u budžet primaoca.' }),
    (p) => ({ title: `Bespovratna pomoć državi ${p.to.name}`, body: `${p.from.name} je uplatila ${formatMoney(p.amount)} bez obaveze vraćanja.` })
  ],
  factory_investment_leaders: investmentTemplates('fabrike', 'Najveće ulaganje u fabrike'),
  company_investment_leaders: investmentTemplates('razvojne kompanije', 'Najveće ulaganje u razvojne kompanije'),
  science_investment_leaders: investmentTemplates('naučne centre', 'Najveće ulaganje u naučne centre'),
  infrastructure_investment_leaders: investmentTemplates('infrastrukturu', 'Najveće ulaganje u infrastrukturu'),
  university_investment_leaders: investmentTemplates('univerzitete', 'Najveće ulaganje u univerzitete'),
  modernization_leaders: investmentTemplates('modernizaciju naoružanja', 'Velika modernizacija vojske'),
  arms_trade: [
    (p) => ({
      title: p.buyers[0] ? `${p.buyers[0].state.name} kupuje naoružanje` : `${p.sellers[0].state.name} prodaje naoružanje`,
      body: `Države su međusobno trgovale oružjem${p.buyers[0] ? `; najveći kupac je ${p.buyers[0].state.name} (${formatMoney(p.buyers[0].amount)})` : ''}${p.sellers[0] ? `, a najviše je prodala ${p.sellers[0].state.name}` : ''}.`,
      details: tradeLines(p)
    }),
    (p) => ({ title: 'Tržište oružja između država', body: `Ukupan promet u ovom potezu: ${formatMoney(p.total)}.`, details: tradeLines(p) })
  ]
};

function financeEventLinks(type, p) {
  if (type.startsWith('state_')) return [...stateLink(p.from), ...stateLink(p.to)];
  if (type !== 'arms_trade') return stateLink(p.state);
  return [...new Map([...p.buyers, ...p.sellers].map((entry) => [entry.state.id, entry.state])).values()].flatMap(stateLink);
}

export { financeEventLinks, financeTemplates };
