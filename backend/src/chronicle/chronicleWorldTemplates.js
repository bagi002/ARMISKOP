import { cityLink, formatMoney, formatNumber, formatPercent, stateLink } from './chronicleFormat.js';

// Sabloni vesti o ekonomiji, politici i rekordima (REQ-SW-241); UN vesti su u chronicleUnTemplates.
const METRIC_LABELS = { budget: 'budžetu', territory: 'teritoriji', armyPoints: 'vojnoj moći', population: 'broju stanovnika', income: 'prihodu', gdpPerCapita: 'BDP-u po stanovniku', knowledge: 'indeksu znanja' };

function unemploymentDetails(p) {
  return [`Prije: ${formatPercent(p.previous)}`, `Sada: ${formatPercent(p.value)}`, `Svjetski prosjek: ${formatPercent(p.worldAverage)}`];
}

const METRIC_UNITS = { budget: ' EUR', income: ' EUR', gdpPerCapita: ' EUR', territory: ' km²', armyPoints: ' poena', population: ' stanovnika' };

function metricValue(p) {
  return `${formatNumber(p.value)}${METRIC_UNITS[p.metric] ?? ''}`;
}

function beforeAfter(p) {
  return [`Prije: ${formatMoney(p.previous)}`, `Sada: ${formatMoney(p.value)}`];
}

const worldTemplates = {
  leader_change: [
    (p) => ({
      title: `${p.state.name} preuzima prvo mjesto po ${METRIC_LABELS[p.metric]}`,
      body: `Dosadašnji lider ${p.previous.name} je pao na drugo mjesto ili niže.`,
      details: [`Novi lider: ${p.state.name} (${metricValue(p)})`, `Dosadašnji lider: ${p.previous.name}`]
    }),
    (p) => ({ title: `Novi lider po ${METRIC_LABELS[p.metric]}: ${p.state.name}`, body: `${p.state.name} je pretekla državu ${p.previous.name} (${metricValue(p)}).` })
  ],
  population_milestone: [
    (p) => ({
      title: p.direction === 'up' ? `${p.state.name} prešla ${formatNumber(p.threshold)} stanovnika` : `${p.state.name} pala ispod ${formatNumber(p.threshold)} stanovnika`,
      body: `Država sada ima ${formatNumber(p.value)} stanovnika.`,
      details: [`Prag: ${formatNumber(p.threshold)}`, `Stanovnika: ${formatNumber(p.value)}`]
    }),
    (p) => ({
      title: p.direction === 'up' ? `Demografski prag: ${p.state.name}` : `Odliv stanovništva: ${p.state.name}`,
      body: `Broj stanovnika ${p.direction === 'up' ? 'premašio je' : 'spustio se ispod'} ${formatNumber(p.threshold)} i iznosi ${formatNumber(p.value)}.`
    })
  ],
  unemployment_low: [
    (p) => ({
      title: `${p.state.name}: nezaposlenost daleko ispod svjetskog prosjeka`,
      body: `Nezaposlenost iznosi ${formatPercent(p.value)}, a svjetski prosjek je ${formatPercent(p.worldAverage)}.`,
      details: unemploymentDetails(p)
    }),
    (p) => ({ title: `Puna zaposlenost na pomolu: ${p.state.name}`, body: `Samo ${formatPercent(p.value)} radno sposobnih je bez posla (svijet: ${formatPercent(p.worldAverage)}).`, details: unemploymentDetails(p) })
  ],
  unemployment_high: [
    (p) => ({
      title: `${p.state.name}: nezaposlenost dvostruko iznad prosjeka`,
      body: `Bez posla je ${formatPercent(p.value)} radno sposobnih, dok je svjetski prosjek ${formatPercent(p.worldAverage)}.`,
      details: unemploymentDetails(p)
    }),
    (p) => ({ title: `Kriza zaposlenosti: ${p.state.name}`, body: `Nezaposlenost je skočila na ${formatPercent(p.value)} (svijet: ${formatPercent(p.worldAverage)}).`, details: unemploymentDetails(p) })
  ],
  unemployment_leader: [
    (p) => ({
      title: `${p.state.name} ima najmanju nezaposlenost na svijetu`,
      body: `Sa ${formatPercent(p.value)} nezaposlenih ${p.state.name} je pretekla državu ${p.previous.name}.`,
      details: [`Nezaposlenost: ${formatPercent(p.value)}`, `Svjetski prosjek: ${formatPercent(p.worldAverage)}`]
    }),
    (p) => ({ title: `Rekord zaposlenosti: ${p.state.name}`, body: `Nijedna država nema manje nezaposlenih (${formatPercent(p.value)}).` })
  ],
  budget_negative: [
    (p) => ({
      title: `Budžet države ${p.state.name} pao ispod nule`,
      body: `Obračun poteza završio je s manjkom od ${formatMoney(Math.abs(p.value))}.`,
      details: p.previous != null ? beforeAfter(p) : []
    }),
    (p) => ({
      title: `${p.state.name} ulazi u novi potez s deficitom`,
      body: p.previous != null
        ? `Saldo je pao sa ${formatMoney(p.previous)} na ${formatMoney(p.value)}.`
        : `Na kraju obračuna stanje u državnoj kasi je ${formatMoney(p.value)}.`
    })
  ],
  capital_moved: [
    (p) => ({ title: `${p.state.name} seli prijestonicu`, body: `Nova prijestonica je ${p.to.name}; dosadašnja je bila ${p.from.name}.` }),
    (p) => ({ title: `Nova prijestonica: ${p.to.name}`, body: `${p.state.name} je premjestila sjedište vlasti iz grada ${p.from.name}.` })
  ],
  largest_city: [
    (p) => ({ title: `${p.city.name} je najveći grad svijeta`, body: `Grad države ${p.state.name} ima ${formatNumber(p.value)} stanovnika.` }),
    (p) => ({ title: `Novi rekord: ${p.city.name}`, body: `Najnaseljeniji grad svijeta sada je u državi ${p.state.name}.` })
  ],
  factory_record: [
    (p) => ({ title: `Rekordna fabrika: nivo ${p.level}`, body: `Fabrika „${p.factory.name}“ u gradu ${p.city.name} je najrazvijenija na svijetu.` }),
    (p) => ({ title: `${p.city.name} dobija najjaču fabriku`, body: `„${p.factory.name}“ je prva dostigla nivo ${p.level}.` })
  ]
};

function worldEventLinks(type, p) {
  if (type === 'leader_change' || type === 'unemployment_leader') return [...stateLink(p.state), ...stateLink(p.previous)];
  if (type === 'capital_moved') return [...stateLink(p.state), ...cityLink(p.to)];
  if (type === 'largest_city' || type === 'factory_record') return [...cityLink(p.city), ...stateLink(p.state)];
  return stateLink(p.state);
}

export { worldEventLinks, worldTemplates };
