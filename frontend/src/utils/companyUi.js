import { categoryLabel } from './procurementUi.js';

// Oznake za kartice AI kompanija (REQ-SW-172, REQ-SW-173).
const COMPANY_STATUS_LABELS = { healthy: 'Stabilna', caution: 'Oprez', crisis: 'Kriza' };
const GOAL_LABELS = { profit: 'Profitabilnost', growth: 'Rast', safety: 'Sigurnost', reliability: 'Pouzdanost', innovation: 'Inovacija' };
const GOAL_KEYS = Object.keys(GOAL_LABELS);
const NAMING_STYLE_LABELS = { eastern: 'Istočni (T-XX, BMP-X)', western: 'Zapadni (MXXX, F-XX)', european: 'Evropski (Leopard, CV90)' };
const LINE_STATE_LABELS = { building: 'U izgradnji', active: 'Radi', idle: 'Bez posla', mothballed: 'Konzervirana', sold: 'Prodata' };
const PROJECT_TYPE_LABELS = {
  upgrade: 'Nova verzija (modernizacija)', family: 'Nova porodica', economy: 'Ekonomska varijanta (E)',
  specialized: 'Specijalizovana varijanta (S)', category: 'Ulazak u kategoriju', special: 'Premijum model preko granice',
  process: 'Jeftinija izrada'
};
const projectTypeLabel = (project) => (project.isForTender ? 'Model za tender' : PROJECT_TYPE_LABELS[project.projectType] ?? project.projectType);
const PROJECT_STATUS_LABELS = { active: 'U toku', done: 'Završen', cancelled: 'Otkazan' };
const LEDGER_LABELS = {
  initial_capital: 'Početni kapital', sale: 'Prodaja', production: 'Proizvodnja', setup: 'Pripremni radovi', maintenance: 'Održavanje linija',
  storage: 'Skladištenje', support: 'Podrška proizvoda', research: 'Istraživanje', investment: 'Investicija', development: 'Razvoj',
  interest: 'Kamata', credit_draw: 'Povlačenje kredita', credit_repay: 'Otplata kredita', penalty: 'Penali', overdue_costs: 'Zaostali troškovi',
  line_sale: 'Prodaja linije', export: 'Izvoz i remont', gm_adjustment: 'GM intervencija',
  buyer_payment: 'Uplata kupca', refund: 'Povrat kupcu'
};
const DECISION_STATUS_LABELS = { applied: 'Primijenjeno', rejected: 'Odbijeno', skipped: 'Preskočeno' };
const EXPERIMENT_STATUS_LABELS = { running: 'U toku', kept: 'Zadržano', reverted: 'Vraćeno', unreliable: 'Neupotrebljivo (GM uticaj)' };
const PARAMETER_OWNER_LABELS = { code: 'Kod (senke, kalibracija)', agent: 'Agent (tržište i eksperimenti)', gm: 'Samo GM' };
const SOURCE_LABELS = { rules: 'Pravila uprave', gm: 'GM', code: 'Učenje', learning: 'Učenje (tržište, prognoza)', experiment: 'Eksperiment', initial: 'Početno' };

// Kategorije kompanije od glavne ka dodatnoj (REQ-SW-1494).
function formatCompanyCategories(company) {
  return [company.primaryCategory, company.secondaryCategory, company.tertiaryCategory].filter(Boolean).map(categoryLabel).join(' / ');
}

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
  formatCompanyCategories,
  formatGoalWeights,
  projectTypeLabel
};
