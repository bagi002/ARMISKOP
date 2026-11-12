import { formatMoney, formatNumber, formatPercent, stateLink } from './chronicleFormat.js';

// Sabloni vesti o kreditima, poklonima, trgovini oruzjem i ulaganjima drzava (REQ-SW-278, REQ-SW-279).
function creditDetails(p) {
  return [`Iznos: ${formatMoney(p.amount)}`, `Kamata: ${formatPercent(p.interestPercent)}`, `Broj rata: ${p.installments}`];
}

function investmentTemplates(subject, title) {
  return [
    (p) => ({
      title: `${title}: ${p.state.name}`,
      body: `${p.state.name} je u ovom potezu najvise ulozila u ${subject}: ${formatMoney(p.amount)}.`,
      details: [`Ulozeno: ${formatMoney(p.amount)}`, `Ukupno u svetu: ${formatMoney(p.total)}`, `Broj drzava koje su ulagale: ${p.count}`]
    }),
    (p) => ({
      title: `${p.state.name} predvodi ulaganja u ${subject}`,
      body: `Najvece ulaganje poteza u ${subject} iznosi ${formatMoney(p.amount)}.`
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
    (p) => ({ title: `${p.from.name} odobrava kredit drzavi ${p.to.name}`, body: `Kredit od ${formatMoney(p.amount)} vraca se u ${p.installments} rata uz kamatu ${formatPercent(p.interestPercent)}.`, details: creditDetails(p) }),
    (p) => ({ title: `${p.to.name} se zaduzuje kod drzave ${p.from.name}`, body: `${p.to.name} je pozajmila ${formatMoney(p.amount)}; dug ce otplacivati ${p.installments} poteza.`, details: creditDetails(p) })
  ],
  state_grant: [
    (p) => ({ title: `${p.from.name} poklanja ${formatMoney(p.amount)} drzavi ${p.to.name}`, body: 'Bespovratna pomoc je uplacena direktno u budzet primaoca.' }),
    (p) => ({ title: `Bespovratna pomoc drzavi ${p.to.name}`, body: `${p.from.name} je uplatila ${formatMoney(p.amount)} bez obaveze vracanja.` })
  ],
  factory_investment_leaders: investmentTemplates('fabrike', 'Najvece ulaganje u fabrike'),
  infrastructure_investment_leaders: investmentTemplates('infrastrukturu', 'Najvece ulaganje u infrastrukturu'),
  university_investment_leaders: investmentTemplates('univerzitete', 'Najvece ulaganje u univerzitete'),
  modernization_leaders: investmentTemplates('modernizaciju naoruzanja', 'Velika modernizacija vojske'),
  arms_trade: [
    (p) => ({
      title: p.buyers[0] ? `${p.buyers[0].state.name} kupuje naoruzanje` : `${p.sellers[0].state.name} prodaje naoruzanje`,
      body: `Drzave su medjusobno trgovale oruzjem${p.buyers[0] ? `; najveci kupac je ${p.buyers[0].state.name} (${formatMoney(p.buyers[0].amount)})` : ''}${p.sellers[0] ? `, a najvise je prodala ${p.sellers[0].state.name}` : ''}.`,
      details: tradeLines(p)
    }),
    (p) => ({ title: 'Trziste oruzja izmedju drzava', body: `Ukupan promet u ovom potezu: ${formatMoney(p.total)}.`, details: tradeLines(p) })
  ]
};

function financeEventLinks(type, p) {
  if (type.startsWith('state_')) return [...stateLink(p.from), ...stateLink(p.to)];
  if (type !== 'arms_trade') return stateLink(p.state);
  return [...new Map([...p.buyers, ...p.sellers].map((entry) => [entry.state.id, entry.state])).values()].flatMap(stateLink);
}

export { financeEventLinks, financeTemplates };
