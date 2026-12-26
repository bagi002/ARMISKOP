// Balansne konstante AI kompanija (plan reforme nabavke, Dodatak A). Jedna verzionisana politika.
const COMPANY_POLICY_VERSION = 1;

const COMPANY_CATEGORIES = Object.freeze(['small_arms', 'armored_vehicles', 'artillery', 'tanks', 'pvo', 'helicopters', 'aircraft']);

// Standardni modul: referentnih komada po potezu (Dodatak A).
const STANDARD_MODULE_UNITS = Object.freeze({
  small_arms: 1200, armored_vehicles: 24, artillery: 16, tanks: 12, pvo: 8, helicopters: 6, aircraft: 4
});

const COST_RATES = Object.freeze({ material: 0.45, labor: 0.25 });

const LINE_MAINTENANCE_RATES = Object.freeze({ active: 0.02, idle: 0.005, mothballed: 0.002, building: 0, sold: 0 });

const STORAGE_RATE = 0.005;
const SUPPORT_RATES = Object.freeze({ production: 0.005, stock: 0.001 });

const TECH = Object.freeze({
  primary: 0.45,
  secondary: 0.35,
  entryFloor: 0.25,
  upgradeRate: 0.08,
  familyRate: 0.15,
  researchRate: 0.03,
  researchFullShareOfQ: 0.25,
  // Rad na ugovorima donosi iskustvo (REQ-SW-1491): pun prirast kad narudzbe zauzmu cetvrtinu linija kategorije.
  productionRate: 0.02,
  productionFullShare: 0.25,
  capPerFourTurns: 0.12,
  decayPerTurn: 0.01,
  decayAfterTurns: 8
});

const POSITION_LEVEL_OFFSETS = Object.freeze({ premium: 0, standard: 0.1, economy: 0.25 });

const PROJECT_RULES = Object.freeze({
  upgrade: { turns: 2, costShareOfQ: 0.25 },
  family: { turns: 4, costShareOfQ: 0.6 },
  economy: { turns: 1, costShareOfQ: 0.15 },
  specialized: { turns: 1, costShareOfQ: 0.15 },
  // Poseban model po uslovima tendera (REQ-SW-1485); napor iznad znanja i dio preko granice mnoze trosak.
  special: { turns: 3, costShareOfQ: 0.4 },
  // Jeftinija izrada postojeceg modela (REQ-SW-1491).
  process: { turns: 2, costShareOfQ: 0.15 },
  category: { turns: 4, costShareOfQ: 1.0 }
});

const MAX_PARALLEL_PROJECTS = 2;
const CATEGORY_ENTRY_COOLDOWN_TURNS = 8;

const SETUP_SHARES = Object.freeze({ family: 0.1, version: 0.05, restart: 0.1 });

const CAPACITY_RULES = Object.freeze({
  expansionCostMultiplier: 2,
  preparationTurns: 2,
  growthCapPerFourTurns: 0.25,
  // Prosirenje pokriveno ugovorima sme brze (REQ-SW-225).
  coveredGrowthCapPerFourTurns: 0.5,
  addShare: 0.25,
  severeAddShare: 0.5,
  severeBacklogTurns: 8,
  maxParallelBuilds: 2,
  salvageShare: 0.3,
  minimumModuleShare: 0.25,
  entryModuleShare: 0.5,
  idleToMothballTurns: 4,
  reactivationShare: 0.05
});

const LEARNING_CURVE = Object.freeze({ perDoubling: 0.03, maximum: 1.1, keepOnVersion: 0.7 });

const CREDIT_RULES = Object.freeze({ contractShare: 0.5, stockShare: 0.25, interestPerTurn: 0.02, repayShare: 0.25 });

// Finansiranje ugovora (REQ-SW-191): sopstveni novac ima nizu oportunitetnu cenu od kredita.
const FINANCING_RULES = Object.freeze({
  ownRatePerTurn: 0.005, creditRatePerTurn: CREDIT_RULES.interestPerTurn, standardAdvance: 0.3, maxAdvanceAdjustment: 0.08, advanceStep: 0.05
});

const PRICE_DEFAULTS = Object.freeze({
  marketLimit: 0.1,
  contractLimit: 0.1,
  totalFloor: -0.15,
  totalCeiling: 0.15,
  hardFloor: -0.19,
  hardCeiling: 0.3,
  stepLimit: 0.02
});

const PENALTY_DEFAULTS = Object.freeze({ rate: 0.01, cap: 0.05 });

const INDUSTRY_FACTOR_DEFAULT = 0.3;
const INDUSTRY_FACTOR_BOUNDS = Object.freeze({ min: 0.1, max: 0.6 });

const TRIAL_SERIES_SHARE = 0.5;
const PAYMENT_TOLERANCE_TURNS = 1;
// Naknada pri otkazu iz uplacenog a nepredatog, kao udeo nepredate vrednosti (REQ-SW-223).
const CONTRACT_CANCEL_FEES = Object.freeze({ buyer: 0.1, default: 0.2 });
const OFFER_VALIDITY_TURNS = 1;
const MAX_NEGOTIATION_ROUNDS = 3;
const MAX_CONTRACT_VARIANTS = 3;
const STOCK_RESERVATION_MAX_TURNS = 2;
const PLANNING_HORIZON_TURNS = 16;
const PORTFOLIO_HARD_LIMIT = 8;
const PROACTIVE_OFFER_RULES = Object.freeze({ perStateCooldownTurns: 4, maxOpenPerCompany: 3 });
// Osnovna zaliha bez narudzbina (REQ-SW-179): udeo poteza ucinka linije kao planska traznja.
// Kategorija u kojoj firma nema kupaca drzi samo cetvrtinu osnovne zalihe (REQ-SW-1490).
const BASE_STOCK_RULES = Object.freeze({ outputShare: 1, idleMarketShare: 0.25, phases: Object.freeze(['growth', 'maturity']) });
// Uspavan proizvod i zetva kategorije (REQ-SW-186), likvidnost u krizi (REQ-SW-189).
const DORMANCY_RULES = Object.freeze({
  noOrderTurns: 8,
  harvestShare: 0.05,
  harvestSaleIdleTurns: 8,
  crisisLiquidityDiscount: 0.03
});

export {
  BASE_STOCK_RULES,
  CONTRACT_CANCEL_FEES,
  DORMANCY_RULES,
  CAPACITY_RULES,
  CATEGORY_ENTRY_COOLDOWN_TURNS,
  COMPANY_CATEGORIES,
  COMPANY_POLICY_VERSION,
  COST_RATES,
  CREDIT_RULES,
  FINANCING_RULES,
  INDUSTRY_FACTOR_BOUNDS,
  INDUSTRY_FACTOR_DEFAULT,
  LEARNING_CURVE,
  LINE_MAINTENANCE_RATES,
  MAX_CONTRACT_VARIANTS,
  MAX_NEGOTIATION_ROUNDS,
  MAX_PARALLEL_PROJECTS,
  OFFER_VALIDITY_TURNS,
  PAYMENT_TOLERANCE_TURNS,
  PENALTY_DEFAULTS,
  PLANNING_HORIZON_TURNS,
  PORTFOLIO_HARD_LIMIT,
  POSITION_LEVEL_OFFSETS,
  PRICE_DEFAULTS,
  PROACTIVE_OFFER_RULES,
  PROJECT_RULES,
  SETUP_SHARES,
  STANDARD_MODULE_UNITS,
  STOCK_RESERVATION_MAX_TURNS,
  STORAGE_RATE,
  SUPPORT_RATES,
  TECH,
  TRIAL_SERIES_SHARE
};
