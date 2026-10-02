// Oznake za kartice AI kompanija (REQ-SW-172, REQ-SW-173).
const COMPANY_STATUS_LABELS = { healthy: 'Stabilna', caution: 'Oprez', crisis: 'Kriza' };
const GOAL_LABELS = { profit: 'Profitabilnost', growth: 'Rast', safety: 'Sigurnost', reliability: 'Pouzdanost', innovation: 'Inovacija' };
const GOAL_KEYS = Object.keys(GOAL_LABELS);
const NAMING_STYLE_LABELS = { eastern: 'Istocni (T-XX, BMP-X)', western: 'Zapadni (MXXX, F-XX)', european: 'Evropski (Leopard, CV90)' };
const LINE_STATE_LABELS = { building: 'U izgradnji', active: 'Radi', idle: 'Bez posla', mothballed: 'Konzervirana', sold: 'Prodata' };
const PROJECT_TYPE_LABELS = {
  upgrade: 'Nova verzija (modernizacija)', family: 'Nova porodica', economy: 'Ekonomska varijanta (E)',
  specialized: 'Specijalizovana varijanta (S)', category: 'Ulazak u kategoriju'
};
const PROJECT_STATUS_LABELS = { active: 'U toku', done: 'Zavrsen', cancelled: 'Otkazan' };
const LEDGER_LABELS = {
  initial_capital: 'Pocetni kapital', sale: 'Prodaja', production: 'Proizvodnja', setup: 'Pripremni radovi', maintenance: 'Odrzavanje linija',
  storage: 'Skladistenje', support: 'Podrska proizvoda', research: 'Istrazivanje', investment: 'Investicija', development: 'Razvoj',
  interest: 'Kamata', credit_draw: 'Povlacenje kredita', credit_repay: 'Otplata kredita', penalty: 'Penali', overdue_costs: 'Zaostali troskovi',
  line_sale: 'Prodaja linije', gm_adjustment: 'GM intervencija',
  buyer_payment: 'Uplata kupca', refund: 'Povrat kupcu'
};
const DECISION_STATUS_LABELS = { applied: 'Primenjeno', rejected: 'Odbijeno', skipped: 'Preskoceno' };
const EXPERIMENT_STATUS_LABELS = { running: 'U toku', kept: 'Zadrzano', reverted: 'Vraceno', unreliable: 'Neupotrebljivo (GM uticaj)' };
const PARAMETER_OWNER_LABELS = { code: 'Kod (senke, kalibracija)', agent: 'Agent (trziste i eksperimenti)', gm: 'Samo GM' };
const SOURCE_LABELS = { rules: 'Pravila uprave', gm: 'GM', code: 'Ucenje', learning: 'Ucenje (trziste, prognoza)', experiment: 'Eksperiment', initial: 'Pocetno' };

function formatGoalWeights(goals) {
  return GOAL_KEYS.map((key) => `${GOAL_LABELS[key]} ${Math.round(Number(goals?.[key] ?? 0) * 100)}%`).join(' · ');
}

export {
  COMPANY_STATUS_LABELS,
  DECISION_STATUS_LABELS,
  EXPERIMENT_STATUS_LABELS,
  GOAL_KEYS,
  GOAL_LABELS,
  LEDGER_LABELS,
  LINE_STATE_LABELS,
  NAMING_STYLE_LABELS,
  PARAMETER_OWNER_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
  SOURCE_LABELS,
  formatGoalWeights
};
