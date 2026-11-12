import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { companyLink, formatMoney, formatNumber, stateLink } from './chronicleFormat.js';

// Sabloni vesti sa trzista naoruzanja (REQ-SW-282).
function label(category) {
  return armyCategoryLabelByValue[category] ?? category;
}

function kindText(p) {
  return p.category ? `, ${label(p.category).toLowerCase()}` : '';
}

function deliveryDetails(p) {
  const unitPrice = p.quantity > 0 ? formatMoney(p.value / p.quantity) : null;
  return [
    `Proizvod: ${p.product}`,
    ...(p.category ? [`Vrsta: ${label(p.category)}`] : []),
    `Kolicina: ${formatNumber(p.quantity)}`,
    `Vrednost: ${formatMoney(p.value)}`,
    ...(unitPrice ? [`Cena po komadu: ${unitPrice}`] : [])
  ];
}

const marketTemplates = {
  market_shortage: [
    (p) => ({
      title: `Nestasica na trzistu: ${label(p.category)}`,
      body: `Na isporuku ceka ${formatNumber(p.backlog)} komada, a zalihe i kapacitet jednog poteza su ${formatNumber(p.stock + p.capacity)}.`,
      details: [`Na cekanju: ${formatNumber(p.backlog)}`, `Zalihe: ${formatNumber(p.stock)}`, `Kapacitet: ${formatNumber(p.capacity)}`]
    }),
    (p) => ({ title: `Proizvodjaci ne stizu: ${label(p.category)}`, body: `Narudzbe premasuju ono sto industrija moze da isporuci; kupci cekaju.` })
  ],
  price_surge: [
    (p) => ({
      title: `Skok cena: ${label(p.category)} +${p.percent}%`,
      body: `Prosecna cena porasla je sa ${formatMoney(p.previous)} na ${formatMoney(p.value)}.`,
      details: [`Pre: ${formatMoney(p.previous)}`, `Sada: ${formatMoney(p.value)}`]
    }),
    (p) => ({ title: `Poskupljenje naoruzanja: ${label(p.category)}`, body: `Kupci placaju ${p.percent}% vise nego pre tri meseca.` })
  ],
  market_leader: [
    (p) => ({ title: `${p.company.name} najveci proizvodjac: ${label(p.category)}`, body: `Kompanija je pretekla proizvodjaca ${p.previous.name} po kapacitetu proizvodnje (${formatNumber(p.capacity)}).` }),
    (p) => ({ title: `Novi lider trzista: ${p.company.name}`, body: `U kategoriji ${label(p.category)} vise niko ne proizvodi vise od nje.` })
  ],
  company_expansion: [
    (p) => ({ title: `${p.company.name} ulazi u novu oblast`, body: `Kompanija je otvorila proizvodnju: ${p.categories.map(label).join(', ')}.` }),
    (p) => ({ title: `Sirenje proizvodnje: ${p.company.name}`, body: `Nova proizvodna linija za ${p.categories.map(label).join(', ')}.` })
  ],
  biggest_delivery: [
    (p) => ({
      title: `Najveca isporuka poteza: ${p.state.name}`,
      body: `${p.company.name} je isporucila ${formatNumber(p.quantity)} komada (${p.product}${kindText(p)}) u vrednosti od ${formatMoney(p.value)}.`,
      details: deliveryDetails(p)
    }),
    (p) => ({
      title: `${p.product} stize u ${p.state.name}`,
      body: `Isporuka od ${formatNumber(p.quantity)} komada${p.category ? ` (${label(p.category).toLowerCase()})` : ''}, vrednost ${formatMoney(p.value)}, od kompanije ${p.company.name}.`,
      details: deliveryDetails(p)
    })
  ]
};

function marketEventLinks(type, p) {
  if (type === 'market_leader') return [...companyLink(p.company), ...companyLink(p.previous)];
  if (type === 'biggest_delivery') return [...stateLink(p.state), ...companyLink(p.company)];
  return companyLink(p.company);
}

export { marketEventLinks, marketTemplates };
