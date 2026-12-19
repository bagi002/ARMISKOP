import { GOAL_KEYS } from './companyUi';

// Opis agenta kompanije za GM (REQ-SW-169, REQ-SW-170): sta meri svaki cilj, na sta uticu parametri i oznake odluka.
const GOAL_HINTS = {
  profit: {
    kpi: 'Operativna marža posljednja 4 poteza (-20% = 0, +40% = 100%).',
    drives: 'Daje korist investicijama u linije sa povratom u ciljnom roku i razvoju proizvoda.'
  },
  growth: {
    kpi: 'Rast prihoda prema prethodna 4 poteza i prosječan udio na tržištu.',
    drives: 'Daje korist investicijama u linije, razvoju nasljednika i ulasku u novu kategoriju.'
  },
  safety: {
    kpi: 'Novac prema ciljnoj likvidnosti, umanjen za udio kredita.',
    drives: 'Ne povećava korist nijedne opcije; ulazi u skor i u izbor eksperimenta kada je najslabiji.'
  },
  reliability: {
    kpi: 'Isporuke na vrijeme, umanjene za otkaze krivicom firme.',
    drives: 'Ne povećava korist nijedne opcije; ulazi u skor i u izbor eksperimenta kada je najslabiji.'
  },
  innovation: {
    kpi: 'Udio prodaje novih proizvoda i tehnološki nivo prema konkurenciji.',
    drives: 'Daje korist razvoju nasljednika, ulasku u novu kategoriju i istraživanju.'
  }
};

const PRODUCT_MIX_LABELS = { balanced: 'uravnotežen ATK/DEF/HELTH', defense: 'naglašena odbrana', attack: 'naglašen napad', health: 'naglašena izdržljivost' };

const PARAMETER_GROUPS = [
  { key: 'pricing', label: 'Cijene i pregovori', keys: ['priceAggressiveness', 'minContractMargin', 'concessionRate', 'preferredAdvance', 'minimumAdvance', 'buyerStrictness', 'loyaltyDiscount', 'strategicWeight'] },
  { key: 'stock', label: 'Zaliha i proizvodnja', keys: ['stockTargetTurns', 'speculativeStockTurns', 'minNewProductionMargin', 'targetUtilization'] },
  { key: 'capital', label: 'Ulaganja, novac i rizik', keys: ['investmentShare', 'paybackTarget', 'liquidityReserveTurns', 'riskAversion'] },
  { key: 'development', label: 'Razvoj i portfolio', keys: ['researchShare', 'successorThreshold', 'portfolioWidth', 'categoryEntryThreshold', 'maxCategories'] },
  { key: 'forecast', label: 'Prognoza i signali (uci kod)', keys: ['forecastAlpha', 'signalWarWeight', 'signalBudgetWeight', 'optimismCorrection', 'typicalLifecycle'] }
];

const PARAMETER_HINTS = {
  priceAggressiveness: 'Pomjera ciljnu korekciju cijene: 1,0 = 2 pp (minus jeftinije radi udjela, plus skuplje radi marže).',
  minContractMargin: 'Ispod ove marže firma ne nudi ugovor.',
  concessionRate: 'Koliko popusta firma daje po krugu pregovora.',
  preferredAdvance: 'Avans u osnovnoj varijanti ponude (ugovor uzima veći od ovog i minimalnog).',
  minimumAdvance: 'Tvrdi pod avansa; rizičnijim kupcima se dodaje 10-20 pp.',
  buyerStrictness: 'Plus = strože klase rizika kupaca (veći avans, manje rata); 1,0 pomjera pragove za 5 pp.',
  loyaltyDiscount: 'Popust kupcu koji već koristi istu porodicu.',
  strategicWeight: 'Koliko strateški posao (novi kupac, velika količina) podiže vrijednost ponude.',
  stockTargetTurns: 'Koliko poteza prognozirane prodaje firma drži na slobodnoj zalihi.',
  speculativeStockTurns: 'Dodatna zaliha kada signali rata ili budžeta najavljuju rast tražnje.',
  minNewProductionMargin: 'Najmanja marža da bi se proizvodilo za zalihu.',
  targetUtilization: 'Planirano opterecenje linija iznad kog firma siri kapacitet unaprijed (uz rast tražnje).',
  investmentShare: 'Dio slobodnog novca koji smije u jednu investiciju.',
  paybackTarget: 'Najduži prihvatljiv povrat investicije.',
  liquidityReserveTurns: 'Koliko poteza fiksnih troškova firma čuva van razvojnog fonda.',
  riskAversion: 'Koliko nesigurnost umanjuje korisnost opcije (U = korist - lambda x rizik).',
  researchShare: 'Dio razvojnog fonda za bazno istraživanje.',
  successorThreshold: 'Potreba za nasljednikom (SNI) iznad koje firma pokreće razvoj.',
  portfolioWidth: 'Najviše proizvoda u proizvodnji; puna kvota blokira nove varijante i ulazak u kategoriju.',
  categoryEntryThreshold: 'Ocjena prilike (privlačnost x sposobnost) iznad koje firma ulazi u novu kategoriju.',
  maxCategories: 'Najviše kategorija u kojima firma proizvodi.',
  forecastAlpha: 'Koliko brzo prognoza tražnje prati nove porudžbine.',
  signalWarWeight: 'Koliko ratni signal podiže ciljnu zalihu u ratnim kategorijama.',
  signalBudgetWeight: 'Koliko rast prihoda država podiže ciljnu zalihu.',
  optimismCorrection: 'Množilac očekivanih efekata ulaganja; kod ga smanjuje kada rezultati podbace.',
  typicalLifecycle: 'Starost proizvoda poslije koje raste potreba za nasljednikom.'
};

const ACTION_LABELS = {
  SET_TARGET_ADJUSTMENT: 'Ciljna korekcija cijene',
  STOP_NEW_PRODUCTION: 'Obustava nove proizvodnje',
  SELL_LINE: 'Prodaja linije',
  START_LINE_INVESTMENT: 'Investicija u liniju',
  START_PRODUCT_DEVELOPMENT: 'Razvoj proizvoda',
  ENTER_CATEGORY: 'Ulazak u kategoriju',
  ALLOCATE_RESEARCH: 'Istraživanje',
  SEND_PROACTIVE_OFFER: 'Ponuda na inicijativu firme',
  START_POLICY_EXPERIMENT: 'Početak eksperimenta',
  BOARD_SUMMARY: 'Sažetak sjednice',
  PARAMETER_ADAPTATION: 'Korak parametra prema tržištu',
  EXPERIMENT_VERDICT: 'Presuda eksperimenta',
  BUYER_RISK: 'Rizik kupca',
  GM_IDENTITY: 'GM: identitet',
  GM_GOALS: 'GM: težine ciljeva',
  GM_MISSION: 'GM: misija (staro)',
  GM_CASH: 'GM: novac',
  GM_STOCK: 'GM: zaliha',
  GM_PRODUCT: 'GM: novi proizvod'
};

const DECISION_FILTERS = [
  { key: 'all', label: 'Sve', sources: null },
  { key: 'board', label: 'Sjednica uprave', sources: ['rules'] },
  { key: 'learning', label: 'Učenje', sources: ['code'] },
  { key: 'gm', label: 'GM', sources: ['gm'] }
];

function formatParameterValue(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '-';
  return Number.isInteger(number) ? String(number) : String(Number(number.toFixed(3))).replace('.', ',');
}

// Isto pravilo kao backend (agentGoals.resolveWeakestGoal): najveci ponderisani manjak do 100%.
function resolveWeakestGoal(kpis, weights) {
  return [...GOAL_KEYS]
    .filter((key) => Number(weights?.[key] || 0) > 0)
    .sort((left, right) => (Number(kpis?.[left] ?? 0) - 1) * Number(weights[left]) - (Number(kpis?.[right] ?? 0) - 1) * Number(weights[right]))[0] ?? 'profit';
}

export {
  ACTION_LABELS,
  DECISION_FILTERS,
  GOAL_HINTS,
  PARAMETER_GROUPS,
  PARAMETER_HINTS,
  PRODUCT_MIX_LABELS,
  formatParameterValue,
  resolveWeakestGoal
};
