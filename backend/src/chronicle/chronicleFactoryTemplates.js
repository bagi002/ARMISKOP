import { cityLink, companyLink, countNoun, formatMoney, formatNumber, listNames, stateLink } from './chronicleFormat.js';

// Sabloni vesti o fabrikama i kreditima kompanija (REQ-SW-278).
function factoryCount(value) {
  return countNoun(value, 'fabriku', 'fabrike', 'fabrika');
}

function factoryLines(factories) {
  return factories.map((factory) => `${factory.name} (${factory.city.name}), nivo ${factory.level}`);
}

function cities(factories) {
  return listNames([...new Map(factories.map((factory) => [factory.city.id, factory.city])).values()]);
}

function more(p) {
  return p.count > p.factories.length ? ` i još ${p.count - p.factories.length}` : '';
}

const factoryTemplates = {
  factory_built: [
    (p) => ({
      title: p.count > 1 ? `${p.state.name} otvara ${factoryCount(p.count)}` : `Nova fabrika: ${p.factories[0].name}`,
      body: `${p.state.name} je pustila u rad nove pogone u gradu ${cities(p.factories)}${more(p)}.`,
      details: factoryLines(p.factories)
    }),
    (p) => ({
      title: `Gradilište u gradu ${p.factories[0].city.name}`,
      body: `Država ${p.state.name} je izgradila ${factoryCount(p.count)}: ${listNames(p.factories)}${more(p)}.`,
      details: factoryLines(p.factories)
    })
  ],
  factory_closed: [
    (p) => ({
      title: p.count > 1 ? `${p.state.name} ostaje bez ${factoryCount(p.count)}` : `Zatvorena fabrika ${p.factories[0].name}`,
      body: `Pogoni u gradu ${cities(p.factories)} više ne rade za državu ${p.state.name}${more(p)}.`,
      details: factoryLines(p.factories)
    }),
    (p) => ({
      title: `Ugašeni pogoni: ${p.state.name}`,
      body: `Izgubljene su fabrike ${listNames(p.factories)}${more(p)}.`,
      details: factoryLines(p.factories)
    })
  ],
  company_credit: [
    (p) => ({
      title: `${p.company.name} uzima kredit`,
      body: `Dug kompanije prema bankama ${p.previous > 0 ? `porastao je sa ${formatMoney(p.previous)} na` : 'iznosi'} ${formatMoney(p.value)}.`,
      details: [`Dug prije: ${formatMoney(p.previous)}`, `Dug sada: ${formatMoney(p.value)}`]
    }),
    (p) => ({ title: `Zaduženje: ${p.company.name}`, body: `Proizvođač finansira rad kreditom od ukupno ${formatMoney(p.value)}.` })
  ],
  company_credit_repaid: [
    (p) => ({ title: `${p.company.name} vratila kredit`, body: `Kompanija je otplatila dug od ${formatMoney(p.previous)} i posluje bez kredita.` }),
    (p) => ({ title: `Bez dugova: ${p.company.name}`, body: `Kreditna linija od ${formatMoney(p.previous)} je zatvorena.` })
  ],
  factory_investment_top: [
    (p) => ({
      title: `Najveća investicija u fabriku: ${p.factory.name}`,
      body: `${p.state.name} je uložila ${formatMoney(p.amount)} u fabriku ${p.factory.name} (${p.city.name}). ${levelText(p)}`,
      details: investmentDetails(p)
    }),
    (p) => ({
      title: p.levelAfter > p.levelBefore ? `${p.factory.name} raste na nivo ${p.levelAfter}` : `Velika investicija: ${p.factory.name}`,
      body: `Fabrika u gradu ${p.city.name} dobila je najveće ulaganje poteza: ${formatMoney(p.amount)} od države ${p.state.name}. ${levelText(p)}`,
      details: investmentDetails(p)
    })
  ]
};

function levelText(p) {
  return p.levelAfter > p.levelBefore
    ? `Fabrika je sa nivoa ${p.levelBefore} porasla na nivo ${p.levelAfter}.`
    : `Fabrika ostaje na nivou ${p.levelAfter}, ali je bliže sljedećem.`;
}

function investmentDetails(p) {
  return [`Uloženo: ${formatMoney(p.amount)}`, `Nivo prije: ${p.levelBefore}`, `Nivo poslije: ${p.levelAfter}`, `Iskustvo: +${formatNumber(p.xpPoints)} XP`];
}

function factoryEventLinks(type, p) {
  if (type === 'company_credit' || type === 'company_credit_repaid') return companyLink(p.company);
  if (type === 'factory_investment_top') return [...cityLink(p.city), ...stateLink(p.state)];
  const cityRefs = [...new Map(p.factories.map((factory) => [factory.city.id, factory.city])).values()];
  return [...stateLink(p.state), ...cityRefs.flatMap(cityLink)];
}

export { factoryEventLinks, factoryTemplates };
