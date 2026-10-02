import { GOAL_KEYS } from './companyUi';

// Opis agenta kompanije za GM (REQ-SW-169, REQ-SW-170): sta meri svaki cilj, na sta uticu parametri i oznake odluka.
const GOAL_HINTS = {
  profit: {
    kpi: 'Operativna marza poslednja 4 poteza (-20% = 0, +40% = 100%).',
    drives: 'Daje korist investicijama u linije sa povratom u ciljnom roku i razvoju proizvoda.'
  },
  growth: {
    kpi: 'Rast prihoda prema prethodna 4 poteza i prosecan udeo na trzistu.',
    drives: 'Daje korist investicijama u linije, razvoju naslednika i ulasku u novu kategoriju.'
  },
  safety: {
    kpi: 'Novac prema ciljnoj likvidnosti, umanjen za udeo kredita.',
    drives: 'Ne povecava korist nijedne opcije; ulazi u skor i u izbor eksperimenta kada je najslabiji.'
  },
  reliability: {
    kpi: 'Isporuke na vreme, umanjene za otkaze krivicom firme.',
    drives: 'Ne povecava korist nijedne opcije; ulazi u skor i u izbor eksperimenta kada je najslabiji.'
  },
  innovation: {
    kpi: 'Udeo prodaje novih proizvoda i tehnoloski nivo prema konkurenciji.',
    drives: 'Daje korist razvoju naslednika, ulasku u novu kategoriju i istrazivanju.'
  }
};

const PRODUCT_MIX_LABELS = { balanced: 'uravnotezen ATK/DEF/HELTH', defense: 'naglasena odbrana', attack: 'naglasen napad', health: 'naglasena izdrzljivost' };

const PARAMETER_GROUPS = [
  { key: 'pricing', label: 'Cene i pregovori', keys: ['priceAggressiveness', 'minContractMargin', 'concessionRate', 'preferredAdvance', 'minimumAdvance', 'buyerStrictness', 'loyaltyDiscount', 'strategicWeight'] },
  { key: 'stock', label: 'Zaliha i proizvodnja', keys: ['stockTargetTurns', 'speculativeStockTurns', 'minNewProductionMargin', 'targetUtilization'] },
  { key: 'capital', label: 'Ulaganja, novac i rizik', keys: ['investmentShare', 'paybackTarget', 'liquidityReserveTurns', 'riskAversion'] },
  { key: 'development', label: 'Razvoj i portfolio', keys: ['researchShare', 'successorThreshold', 'portfolioWidth', 'categoryEntryThreshold', 'maxCategories'] },
  { key: 'forecast', label: 'Prognoza i signali (uci kod)', keys: ['forecastAlpha', 'signalWarWeight', 'signalBudgetWeight', 'optimismCorrection', 'typicalLifecycle'] }
];

const PARAMETER_HINTS = {
  priceAggressiveness: 'Pomera ciljnu korekciju cene: 1,0 = 2 pp (minus jeftinije radi udela, plus skuplje radi marze).',
  minContractMargin: 'Ispod ove marze firma ne nudi ugovor.',
  concessionRate: 'Koliko popusta firma daje po krugu pregovora.',
  preferredAdvance: 'Avans u osnovnoj varijanti ponude (ugovor uzima veci od ovog i minimalnog).',
  minimumAdvance: 'Tvrdi pod avansa; rizicnijim kupcima se dodaje 10-20 pp.',
  buyerStrictness: 'Plus = stroze klase rizika kupaca (veci avans, manje rata); 1,0 pomera pragove za 5 pp.',
  loyaltyDiscount: 'Popust kupcu koji vec koristi istu porodicu.',
  strategicWeight: 'Koliko strateski posao (novi kupac, velika kolicina) podize vrednost ponude.',
  stockTargetTurns: 'Koliko poteza prognozirane prodaje firma drzi na slobodnoj zalihi.',
  speculativeStockTurns: 'Dodatna zaliha kada signali rata ili budzeta najavljuju rast traznje.',
  minNewProductionMargin: 'Najmanja marza da bi se proizvodilo za zalihu.',
  targetUtilization: 'Planirano opterecenje linija iznad kog firma siri kapacitet unapred (uz rast traznje).',
  investmentShare: 'Deo slobodnog novca koji sme u jednu investiciju.',
  paybackTarget: 'Najduzi prihvatljiv povrat investicije.',
  liquidityReserveTurns: 'Koliko poteza fiksnih troskova firma cuva van razvojnog fonda.',
  riskAversion: 'Koliko nesigurnost umanjuje korisnost opcije (U = korist - lambda x rizik).',
  researchShare: 'Deo razvojnog fonda za bazno istrazivanje.',
  successorThreshold: 'Potreba za naslednikom (SNI) iznad koje firma pokrece razvoj.',
  portfolioWidth: 'Najvise proizvoda u proizvodnji; puna kvota blokira nove varijante i ulazak u kategoriju.',
  categoryEntryThreshold: 'Ocena prilike (privlacnost x sposobnost) iznad koje firma ulazi u novu kategoriju.',
  maxCategories: 'Najvise kategorija u kojima firma proizvodi.',
  forecastAlpha: 'Koliko brzo prognoza traznje prati nove porudzbine.',
  signalWarWeight: 'Koliko ratni signal podize ciljnu zalihu u ratnim kategorijama.',
  signalBudgetWeight: 'Koliko rast prihoda drzava podize ciljnu zalihu.',
  optimismCorrection: 'Mnozilac ocekivanih efekata ulaganja; kod ga smanjuje kada rezultati podbace.',
  typicalLifecycle: 'Starost proizvoda posle koje raste potreba za naslednikom.'
};

const ACTION_LABELS = {
  SET_TARGET_ADJUSTMENT: 'Ciljna korekcija cene',
  STOP_NEW_PRODUCTION: 'Obustava nove proizvodnje',
  SELL_LINE: 'Prodaja linije',
  START_LINE_INVESTMENT: 'Investicija u liniju',
  START_PRODUCT_DEVELOPMENT: 'Razvoj proizvoda',
  ENTER_CATEGORY: 'Ulazak u kategoriju',
  ALLOCATE_RESEARCH: 'Istrazivanje',
  SEND_PROACTIVE_OFFER: 'Ponuda na inicijativu firme',
  START_POLICY_EXPERIMENT: 'Pocetak eksperimenta',
  BOARD_SUMMARY: 'Sazetak sjednice',
  PARAMETER_ADAPTATION: 'Korak parametra prema trzistu',
  EXPERIMENT_VERDICT: 'Presuda eksperimenta',
  BUYER_RISK: 'Rizik kupca',
  GM_IDENTITY: 'GM: identitet',
  GM_GOALS: 'GM: tezine ciljeva',
  GM_MISSION: 'GM: misija (staro)',
  GM_CASH: 'GM: novac',
  GM_STOCK: 'GM: zaliha',
  GM_PRODUCT: 'GM: novi proizvod'
};

const DECISION_FILTERS = [
  { key: 'all', label: 'Sve', sources: null },
  { key: 'board', label: 'Sjednica uprave', sources: ['rules'] },
  { key: 'learning', label: 'Ucenje', sources: ['code'] },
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
