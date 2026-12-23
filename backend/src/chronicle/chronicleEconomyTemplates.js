import { cityLink, formatMoney, formatNumber, stateLink } from './chronicleFormat.js';

// Sabloni ekonomskih serija, migracija, rekorda svih vremena i obrazovanja (REQ-SW-284).
const RECORD_LABELS = { budget: 'budžet', armyPoints: 'vojna moć', income: 'prihod' };
const RECORD_UNITS = { armyPoints: ' poena', budget: ' EUR', income: ' EUR' };

const economyTemplates = {
  budget_crisis: [
    (p) => ({
      title: `Budžet države ${p.state.name} i dalje je u minusu`,
      body: `Kasa bilježi manjak od ${formatMoney(Math.abs(p.value))}. Saldo je ispod nule ${p.turns} poteza zaredom.`
    }),
    (p) => ({
      title: `${p.state.name} završava potez s budžetskim manjkom`,
      body: `Državna kasa je ${p.turns}. potez zaredom u minusu. Trenutni saldo je ${formatMoney(p.value)}.`
    })
  ],
  income_decline: [
    (p) => ({
      title: `Prihod države ${p.state.name} pada ${p.turns} poteza zaredom`,
      body: `U posljednjem obračunu država je zabilježila prihod od ${formatMoney(p.value)}.`
    }),
    (p) => ({
      title: `${p.state.name} bilježi novi pad prihoda`,
      body: `Prihod se spustio na ${formatMoney(p.value)}. Pad traje ${p.turns} poteza zaredom.`
    })
  ],
  overindebted: [
    (p) => ({
      title: `${p.state.name} je prezadužena`,
      body: `Dug od ${formatMoney(p.amount)} veći je od budžeta i prihoda poteza zajedno.`,
      details: [`Dug: ${formatMoney(p.amount)}`, `Budžet: ${formatMoney(p.budget)}`, `Prihod poteza: ${formatMoney(p.income)}`]
    }),
    (p) => ({ title: `Dugovi guše državu ${p.state.name}`, body: `Krediti drugih država i MMF-a dostigli su ${formatMoney(p.amount)}.` })
  ],
  migration_wave: [
    (p) => ({
      title: p.direction === 'in' ? `Talas doseljavanja: ${p.state.name}` : `Talas iseljavanja: ${p.state.name}`,
      body: `Broj stanovnika drugih naroda ${p.direction === 'in' ? 'porastao' : 'opao'} je za ${formatNumber(Math.abs(p.delta))} i sada iznosi ${formatNumber(p.value)}.`,
      details: [`Prije: ${formatNumber(p.previous)}`, `Sada: ${formatNumber(p.value)}`]
    }),
    (p) => ({
      title: p.direction === 'in' ? `${p.state.name} privlači doseljenike` : `Stranci napuštaju državu ${p.state.name}`,
      body: `Najveća migracija poteza: ${formatNumber(Math.abs(p.delta))} ljudi.`
    })
  ],
  world_record: [
    (p) => ({
      title: `Rekord svih vremena: ${p.state.name}`,
      body: `Nijedna država prije nje nije prešla granicu od ${formatNumber(p.milestone)}${RECORD_UNITS[p.metric] ?? ''} (${RECORD_LABELS[p.metric]}); ${p.state.name} sada ima ${formatNumber(p.value)}${RECORD_UNITS[p.metric] ?? ''}.`
    }),
    (p) => ({ title: `Istorijska granica: ${formatNumber(p.milestone)}${RECORD_UNITS[p.metric] ?? ''}`, body: `${p.state.name} prva u istoriji prelazi tu granicu (${RECORD_LABELS[p.metric]}).` })
  ],
  engineer_record: [
    (p) => ({ title: `Najbolji inženjer svijeta: ${p.engineer.name}`, body: `Inženjer iz države ${p.engineer.state.name} dostigao je nivo ${p.engineer.level}, najviši u istoriji.` }),
    (p) => ({ title: `Novi rekord znanja: nivo ${p.engineer.level}`, body: `${p.engineer.name} (${p.engineer.state.name}) nadmasio je prethodni rekord (nivo ${p.previous}).` })
  ],
  university_milestone: [
    (p) => ({ title: `${p.university.name} dostiže nivo ${p.level}`, body: `Univerzitet u gradu ${p.city.name} (${p.state.name}) je među najjačima.` }),
    (p) => ({ title: `Uspjeh univerziteta: ${p.university.name}`, body: `Nivo ${p.level} donosi bolje diplomce državi ${p.state.name}.` })
  ]
};

function economyEventLinks(type, p) {
  if (type === 'engineer_record') return [{ kind: 'engineer', id: p.engineer.id, label: p.engineer.name }, ...stateLink(p.engineer.state)];
  if (type === 'university_milestone') return [...cityLink(p.city), ...stateLink(p.state)];
  return stateLink(p.state);
}

export { economyEventLinks, economyTemplates };
