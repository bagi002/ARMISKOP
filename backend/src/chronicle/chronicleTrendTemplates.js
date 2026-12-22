import { cityLink, formatMoney, formatNumber, signed, stateLink } from './chronicleFormat.js';

// Sabloni vesti o promenama drzava i gradova iz prosirenih detektora (REQ-SW-274, REQ-SW-279).
function changeDetails(p, unit = '') {
  return [
    `Pre: ${formatNumber(p.previous)}${unit}`,
    `Sada: ${formatNumber(p.value)}${unit}`,
    `Promena: ${signed(Math.round(p.value - p.previous))}${unit}${percentText(p)}`
  ];
}

const GROWTH_TITLES = {
  armyPoints: 'Najvise ulozila u vojsku',
  income: 'Najveci rast prihoda',
  gdpPerCapita: 'Najveci rast BDP-a po stanovniku',
  knowledge: 'Najveci skok indeksa znanja'
};

const GROWTH_UNITS = { armyPoints: ' poena', income: ' EUR', gdpPerCapita: ' EUR' };

const GROWTH_LABELS = { armyPoints: 'poeni vojske', income: 'prihod', gdpPerCapita: 'BDP po stanovniku', knowledge: 'indeks znanja' };

function growthValue(p, value, withSign = false) {
  const decimals = p.metric === 'gdpPerCapita' || p.metric === 'knowledge';
  const text = decimals ? String(Math.round(value * 100) / 100) : formatNumber(value);
  return `${withSign && value > 0 ? '+' : ''}${text}${GROWTH_UNITS[p.metric] ?? ''}`;
}

function percentText(p) {
  return p.percent !== null && p.percent !== undefined ? ` (${signed(p.percent, '%')})` : '';
}

function topOfTurn(p) {
  return p.topOfTurn ? ' To je najveci rast vojske u svetu ovog poteza.' : '';
}

const trendTemplates = {
  territory_change: [
    (p) => ({
      title: p.percent > 0 ? `${p.state.name} siri granice` : `${p.state.name} gubi teritoriju`,
      body: `Teritorija drzave se za jedan potez promenila za ${signed(p.percent, '%')} i iznosi ${formatNumber(p.value)} km².`,
      details: changeDetails(p, ' km²')
    }),
    (p) => ({
      title: p.percent > 0 ? `Teritorijalni dobitak: ${p.state.name}` : `Teritorijalni gubitak: ${p.state.name}`,
      body: `Karta sveta je ponovo iscrtana: ${p.state.name} ${p.percent > 0 ? 'kontrolise vise' : 'kontrolise manje'} zemlje nego pre tri meseca.`,
      details: changeDetails(p, ' km²')
    })
  ],
  budget_recovered: [
    (p) => ({ title: `${p.state.name} izlazi iz minusa`, body: `Posle perioda duga budzet je ponovo pozitivan (${formatMoney(p.value)}).`, details: changeDetails(p, ' EUR') }),
    (p) => ({ title: `Oporavak finansija: ${p.state.name}`, body: `Drzava je pokrila manjak i ulazi u novi potez sa ${formatMoney(p.value)} u kasi.`, details: changeDetails(p, ' EUR') })
  ],
  army_growth: [
    (p) => ({
      title: `${p.state.name} jaca vojsku`,
      body: `Vojna moc je porasla za ${formatNumber(p.delta)} poena${percentText(p)} i iznosi ${formatNumber(p.value)}.${topOfTurn(p)}`,
      details: changeDetails(p, ' poena')
    }),
    (p) => ({
      title: `Naoruzavanje: ${p.state.name}`,
      body: `Za jedan potez vojska je ojacala sa ${formatNumber(p.previous)} na ${formatNumber(p.value)} poena.${topOfTurn(p)}`,
      details: changeDetails(p, ' poena')
    })
  ],
  army_decline: [
    (p) => ({ title: `${p.state.name}: vojska oslabljena`, body: `Vojna moc je pala za ${formatNumber(Math.abs(p.delta))} poena${percentText(p)} na ${formatNumber(p.value)}.`, details: changeDetails(p, ' poena') }),
    (p) => ({ title: `Teski gubici: ${p.state.name}`, body: `Za jedan potez vojska je spala sa ${formatNumber(p.previous)} na ${formatNumber(p.value)} poena.`, details: changeDetails(p, ' poena') })
  ],
  turn_top_growth: [
    (p) => ({
      title: `${GROWTH_TITLES[p.metric]}: ${p.state.name}`,
      body: `${p.state.name} je u ovom potezu imala najveci rast (${GROWTH_LABELS[p.metric]}): ${growthValue(p, p.delta, true)}, sada ${growthValue(p, p.value)}.`,
      details: [`Pre: ${growthValue(p, p.previous)}`, `Sada: ${growthValue(p, p.value)}`, `Rast: ${growthValue(p, p.delta, true)}${p.percent !== null ? ` (${signed(p.percent, '%')})` : ''}`]
    })
  ],
  city_milestone: [
    (p) => ({
      title: p.direction === 'up' ? `${p.city.name} presao ${formatNumber(p.threshold)} stanovnika` : `${p.city.name} pao ispod ${formatNumber(p.threshold)} stanovnika`,
      body: `Grad drzave ${p.state.name} sada ima ${formatNumber(p.value)} stanovnika.`,
      details: changeDetails(p)
    }),
    (p) => ({
      title: p.direction === 'up' ? `Grad raste: ${p.city.name}` : `Grad se prazni: ${p.city.name}`,
      body: `${p.city.name} (${p.state.name}) ${p.direction === 'up' ? 'premasio je' : 'spustio se ispod'} ${formatNumber(p.threshold)} stanovnika.`
    })
  ]
};

function trendEventLinks(type, p) {
  if (type === 'city_milestone') return [...cityLink(p.city), ...stateLink(p.state)];
  return stateLink(p.state);
}

export { trendEventLinks, trendTemplates };
