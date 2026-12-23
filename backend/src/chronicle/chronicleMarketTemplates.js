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
    `Količina: ${formatNumber(p.quantity)}`,
    `Vrijednost: ${formatMoney(p.value)}`,
    ...(unitPrice ? [`Cijena po komadu: ${unitPrice}`] : [])
  ];
}

const marketTemplates = {
  market_shortage: [
    (p) => ({
      title: `Nestašica na tržištu: ${label(p.category)}`,
      body: `Na isporuku čeka ${formatNumber(p.backlog)} komada, a zalihe i kapacitet jednog poteza su ${formatNumber(p.stock + p.capacity)}.`,
      details: [`Na čekanju: ${formatNumber(p.backlog)}`, `Zalihe: ${formatNumber(p.stock)}`, `Kapacitet: ${formatNumber(p.capacity)}`]
    }),
    (p) => ({ title: `Proizvođači ne stižu: ${label(p.category)}`, body: `Narudžbe premašuju ono što industrija može da isporuči; kupci čekaju.` })
  ],
  price_surge: [
    (p) => ({
      title: `Skok cijena: ${label(p.category)} +${p.percent}%`,
      body: `Prosječna cijena porasla je sa ${formatMoney(p.previous)} na ${formatMoney(p.value)}.`,
      details: [`Prije: ${formatMoney(p.previous)}`, `Sada: ${formatMoney(p.value)}`]
    }),
    (p) => ({ title: `Poskupljenje naoružanja: ${label(p.category)}`, body: `Kupci plaćaju ${p.percent}% više nego prije tri mjeseca.` })
  ],
  market_leader: [
    (p) => ({ title: `${p.company.name} najveći proizvođač: ${label(p.category)}`, body: `Kompanija je pretekla proizvođača ${p.previous.name} po kapacitetu proizvodnje (${formatNumber(p.capacity)}).` }),
    (p) => ({ title: `Novi lider tržišta: ${p.company.name}`, body: `U kategoriji ${label(p.category)} više niko ne proizvodi više od nje.` })
  ],
  company_expansion: [
    (p) => ({ title: `${p.company.name} ulazi u novu oblast`, body: `Kompanija je otvorila proizvodnju: ${p.categories.map(label).join(', ')}.` }),
    (p) => ({ title: `Širenje proizvodnje: ${p.company.name}`, body: `Nova proizvodna linija za ${p.categories.map(label).join(', ')}.` })
  ],
  biggest_delivery: [
    (p) => ({
      title: `Najveća isporuka poteza: ${p.state.name}`,
      body: `${p.company.name} je isporučila ${formatNumber(p.quantity)} komada (${p.product}${kindText(p)}) u vrijednosti od ${formatMoney(p.value)}.`,
      details: deliveryDetails(p)
    }),
    (p) => ({
      title: `${p.product} stiže u ${p.state.name}`,
      body: `Isporuka od ${formatNumber(p.quantity)} komada${p.category ? ` (${label(p.category).toLowerCase()})` : ''}, vrijednost ${formatMoney(p.value)}, od kompanije ${p.company.name}.`,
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
