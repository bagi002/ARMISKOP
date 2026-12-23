import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { companyLink, countNoun, formatMoney, formatNumber, listNames, stateLink } from './chronicleFormat.js';

// Sabloni vesti iz industrije i vojne nabavke (REQ-SW-275).
const STATUS_LABELS = { healthy: 'stabilno poslovanje', caution: 'oprezno poslovanje' };

function productDetails(companies) {
  return companies.slice(0, 8).map(({ company, products }) => `${company.name}: ${products.map((product) => `${product.name} (${armyCategoryLabelByValue[product.category] ?? product.category})`).join(', ')}`);
}
function contractDetails(p) {
  return p.contracts.map((contract) => `${contract.company.name}: ${contract.product} x${formatNumber(contract.quantity)} - ${formatMoney(contract.value)}`);
}

function contractCount(value) {
  return countNoun(value, 'ugovor', 'ugovora', 'ugovora');
}

const industryTemplates = {
  company_crisis: [
    (p) => ({ title: `${p.company.name} u krizi`, body: `Kompanija nema dovoljno slobodnog novca za obaveze; uprava traži izlaz.` }),
    (p) => ({ title: `Teški dani za ${p.company.name}`, body: `Proizvođač naoružanja je zapao u finansijsku krizu, što može usporiti isporuke.` })
  ],
  company_recovery: [
    (p) => ({ title: `${p.company.name} izlazi iz krize`, body: `Kompanija je stabilizovala finansije (${STATUS_LABELS[p.status] ?? p.status}).` }),
    (p) => ({ title: `Oporavak: ${p.company.name}`, body: `Poslije krize proizvođač ponovo posluje bez dospjelih dugova.` })
  ],
  product_launch: [
    (p) => ({
      title: p.count > 1 ? `Na tržištu ${countNoun(p.count, 'novi proizvod', 'nova proizvoda', 'novih proizvoda')}` : `Novo na tržištu: ${p.companies[0].products[0].name}`,
      body: `Novu ponudu predstavljaju: ${listNames(p.companies.map(({ company }) => company))}.`,
      details: productDetails(p.companies)
    }),
    (p) => ({
      title: `Novi modeli naoružanja`,
      body: `Vojni market dobija ${countNoun(p.count, 'novi proizvod', 'nova proizvoda', 'novih proizvoda')} od ${countNoun(p.companies.length, 'kompanije', 'kompanije', 'kompanija')}.`,
      details: productDetails(p.companies)
    })
  ],
  arms_contracts: [
    (p) => ({
      title: `${p.state.name} potpisuje ${contractCount(p.count)} o nabavci`,
      body: `Ukupna vrijednost ugovora je ${formatMoney(p.totalValue)} za ${formatNumber(p.quantity)} komada naoružanja.`,
      details: contractDetails(p)
    }),
    (p) => ({
      title: `Nabavka naoružanja: ${p.state.name}`,
      body: `Država je naručila ${formatNumber(p.quantity)} komada opreme (${contractCount(p.count)}, ${formatMoney(p.totalValue)}).`,
      details: contractDetails(p)
    })
  ]
};

function industryEventLinks(type, p) {
  if (type === 'arms_contracts') {
    const companies = [...new Map(p.contracts.map((contract) => [contract.company.id, contract.company])).values()];
    return [...stateLink(p.state), ...companies.flatMap(companyLink)];
  }
  if (type === 'product_launch') return p.companies.slice(0, 6).flatMap(({ company }) => companyLink(company));
  return companyLink(p.company);
}

export { industryEventLinks, industryTemplates };
