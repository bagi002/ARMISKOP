// Države, gradovi i početni scenario izmišljenog kontinenta oko Srebrnog mora (REQ-SW-628). Zlatno Carstvo je
// konfederacija (carstvo), a njene članice su kraljevine; ostalih šest država je nezavisno. Gradovi su [ime, x, y]
// u normalizovanim koordinatama; prvi grad je prijestonica.

const EMPIRE = 'Zlatno Carstvo';

const REALMS = [
  {
    name: EMPIRE, type: 'confederation', startingBudgetEur: 760000, color: '#7b3fa0',
    members: [
      { key: 's0m0', name: 'Kraljevina Zlatograd', startingBudgetEur: 540000, color: '#6a3590', contributionPercent: 60,
        cities: [['Zlatograd', 0.53, 0.60], ['Carev Most', 0.55, 0.70], ['Zlatna Luka', 0.60, 0.53], ['Vedrin', 0.66, 0.62], ['Trnovac', 0.47, 0.66]] },
      { key: 's0m1', name: 'Kraljevina Primorje', startingBudgetEur: 390000, color: '#8447ab', contributionPercent: 60,
        cities: [['Bijela Stijena', 0.24, 0.49], ['Novi Brod', 0.27, 0.41], ['Ravnica', 0.34, 0.53], ['Vranjevo', 0.31, 0.46]] },
      { key: 's0m2', name: 'Kraljevina Podgorje', startingBudgetEur: 350000, color: '#9a5cc0', contributionPercent: 60,
        cities: [['Visoki Grad', 0.43, 0.30], ['Srebrni Brod', 0.50, 0.37], ['Kosijer', 0.37, 0.36], ['Kula', 0.46, 0.24]] },
      { key: 's0m3', name: 'Kraljevina Dubrava', startingBudgetEur: 270000, color: '#b07ad1', contributionPercent: 60,
        cities: [['Hrastovac', 0.34, 0.72], ['Zelenac', 0.40, 0.80], ['Lisac', 0.27, 0.78], ['Mahovac', 0.38, 0.66]] }
    ]
  },
  { key: 's1', name: 'Snježna Krajina', startingBudgetEur: 480000, color: '#4a7a9c',
    cities: [['Studenac', 0.29, 0.18], ['Ledena Vrata', 0.34, 0.07], ['Sjeverac', 0.17, 0.27], ['Snježnik', 0.36, 0.14]] },
  { key: 's2', name: 'Teokratija Svjetlogorje', startingBudgetEur: 450000, color: '#c74a4a',
    cities: [['Svijetli Hram', 0.10, 0.56], ['Crkvine', 0.16, 0.51], ['Krstac', 0.14, 0.61], ['Zvonik', 0.05, 0.52]] },
  { key: 's3', name: 'Kneževina Gvozdena Gora', startingBudgetEur: 560000, color: '#7d6b57',
    cities: [['Gvozdenac', 0.60, 0.21], ['Kapija', 0.53, 0.19], ['Rudište', 0.66, 0.29], ['Jezerac', 0.58, 0.30]] },
  { key: 's4', name: 'Kaganat Širokopolje', startingBudgetEur: 420000, color: '#b5653a',
    cities: [['Konjsko Polje', 0.84, 0.33], ['Vjetrovo', 0.77, 0.25], ['Čerga', 0.90, 0.43], ['Humka', 0.78, 0.44]] },
  { key: 's5', name: 'Republika Zlatni Zaliv', startingBudgetEur: 650000, color: '#2e8b7a',
    cities: [['Zaliv', 0.82, 0.63], ['Trgovište', 0.87, 0.73], ['Solana', 0.80, 0.78], ['Svjetionik', 0.86, 0.58]] },
  { key: 's6', name: 'Sultanat Pješčara', startingBudgetEur: 400000, color: '#c9a24a',
    cities: [['Oaza', 0.62, 0.86], ['Suvi Bunar', 0.68, 0.81], ['Dine', 0.51, 0.88], ['Žarište', 0.75, 0.88]] }
];

const KINGDOMS = REALMS[0].members.map((member) => member.name);

const SCENARIO = {
  // Početne vojske: Carstvo drži dvije legije, kraljevine po jednu gardu, nezavisne države po jednu ili dvije.
  armies: {
    [EMPIRE]: [{ name: 'Carska legija', budgetSharePercent: 50 }, { name: 'Zlatna legija', budgetSharePercent: 30 }],
    'Kraljevina Zlatograd': [{ name: 'Kraljevska garda Zlatograda' }],
    'Kraljevina Primorje': [{ name: 'Primorska straža' }],
    'Kraljevina Podgorje': [{ name: 'Podgorski strijelci' }],
    'Kraljevina Dubrava': [{ name: 'Dubravska garda' }],
    'Snježna Krajina': [{ name: 'Sjeverna družina', budgetSharePercent: 60 }, { name: 'Granična straža', budgetSharePercent: 30 }],
    'Teokratija Svjetlogorje': [{ name: 'Sveti red' }],
    'Kneževina Gvozdena Gora': [{ name: 'Gvozdena falanga', budgetSharePercent: 60 }, { name: 'Planinska straža', budgetSharePercent: 30 }],
    'Kaganat Širokopolje': [{ name: 'Stepska horda' }],
    'Republika Zlatni Zaliv': [{ name: 'Najamnička četa Zlatnog Zaliva' }],
    'Sultanat Pješčara': [{ name: 'Pustinjski jahači', budgetSharePercent: 60 }, { name: 'Straža oaza', budgetSharePercent: 30 }]
  },
  armyNames: {
    [EMPIRE]: ['Treća carska legija', 'Legija Srebrnog mora'],
    'Snježna Krajina': ['Ledena družina'],
    'Kaganat Širokopolje': ['Druga horda', 'Stepski strijelci'],
    'Sultanat Pješčara': ['Sultanova garda'],
    'Teokratija Svjetlogorje': ['Vitezovi Hrama']
  },
  startingInfrastructure: 45,
  // Početna diplomatija: kraljevine su bliske, Carstvo ima stare neprijatelje na granicama.
  relations: [
    { a: 'Kraljevina Zlatograd', b: 'Kraljevina Primorje', value: 55 },
    { a: 'Kraljevina Zlatograd', b: 'Kraljevina Podgorje', value: 45 },
    { a: 'Kraljevina Zlatograd', b: 'Kraljevina Dubrava', value: 60 },
    { a: 'Kraljevina Podgorje', b: 'Kraljevina Primorje', value: 20 },
    { a: EMPIRE, b: 'Sultanat Pješčara', value: -55 },
    { a: EMPIRE, b: 'Snježna Krajina', value: -30 },
    { a: EMPIRE, b: 'Republika Zlatni Zaliv', value: 35 },
    { a: 'Teokratija Svjetlogorje', b: 'Kraljevina Primorje', value: -45 },
    { a: 'Kaganat Širokopolje', b: 'Republika Zlatni Zaliv', value: -40 },
    { a: 'Kaganat Širokopolje', b: 'Kneževina Gvozdena Gora', value: -25 },
    { a: 'Snježna Krajina', b: 'Kneževina Gvozdena Gora', value: 40 },
    { a: 'Sultanat Pješčara', b: 'Kaganat Širokopolje', value: 25 }
  ],
  treaties: [
    { kind: 'alliance', a: 'Snježna Krajina', b: 'Kneževina Gvozdena Gora' },
    { kind: 'trade', a: EMPIRE, b: 'Republika Zlatni Zaliv', terms: { durationTurns: 20 } },
    { kind: 'non_aggression', a: 'Kaganat Širokopolje', b: 'Sultanat Pješčara', terms: { durationTurns: 12 } }
  ],
  // Kraljevine imaju po jednu vojsku, a spoljnu politiku vodi Carstvo (bez sopstvenog članstva u UN).
  confederationRules: Object.fromEntries(KINGDOMS.map((name) => [name, { armyAllowed: true, armyLimit: 5000, unAllowed: false }]))
};

const WORLD = {
  id: 'srebrno-more',
  name: 'Srebrno more: Carstvo i kraljevine',
  description: 'Izmišljeni, ručno nacrtan kontinent oko Srebrnog mora: Zlatno Carstvo (konfederacija četiri kraljevine - '
    + 'Zlatograd, Primorje, Podgorje i Dubrava) i šest nezavisnih država - Snježna Krajina na sjeveru, Kneževina Gvozdena '
    + 'Gora u planinama, Kaganat Širokopolje u stepi, trgovačka Republika Zlatni Zaliv, Sultanat Pješčara na jugu i '
    + 'Teokratija Svjetlogorje na zapadnom poluostrvu. Početak sa vojskama, starim savezima i neprijateljstvima.',
  suggestedStartYear: 1960,
  seed: 'srebrno-more',
  grid: { cols: 120, rows: 96 },
  forestShare: 0.24
};

export { REALMS, SCENARIO, WORLD };
