import { DORMANCY_RULES } from './companyConstants.js';

// Portfolio i kategorije (plan 6.7, 6.8).
const PORTFOLIO_LABELS = Object.freeze({ star: 'Zvijezda', cash_cow: 'Stub', question: 'Upitnik', weak: 'Slab' });

function classifyProduct({ share, demandGrowth, marginRate, minMargin }) {
  const strongShare = Number(share) >= 0.25;
  const growing = Number(demandGrowth) > 0.05;

  if (strongShare && growing) return 'star';
  if (strongShare) return 'cash_cow';
  if (growing) return 'question';
  return Number(marginRate) < Number(minMargin) ? 'weak' : 'question';
}

function resolveHhi(shares) {
  return (shares ?? []).reduce((sum, share) => sum + Number(share) ** 2, 0);
}

const SUPPLY_SHORTAGE_SCORE = Object.freeze({ severe: 1, shortage: 0.6 });

// Nestasica (REQ-SW-236): veca od cenovnog signala i stvarne nestasice ponude; rasprodajni popusti
// ne smeju sakriti kategoriju u kojoj nema isporucive robe.
function resolveShortageScore(input) {
  const priceSignal = Math.min(1, Math.max(0, (Number(input.averageAdjustment || 0) + 0.05) / 0.15));
  const supply = input.supply ?? {};
  const supplySignal = supply.severe ? SUPPLY_SHORTAGE_SCORE.severe : supply.shortage ? SUPPLY_SHORTAGE_SCORE.shortage : 0;
  return Math.max(priceSignal, supplySignal);
}

// Kategorija u kojoj niko ne moze da proizvodi je potpuno otvorena, bez obzira na ranije udele (REQ-SW-236).
function resolveCompetitionScore(input) {
  if (input.producers !== undefined && Number(input.producers) === 0) return 1;
  return 1 - Math.min(1, Math.max(0, Number(input.hhi ?? 1)));
}

// Ispraznjena kategorija (REQ-SW-237): niko ne proizvodi niti moze proizvoditi, a nestasica je ozbiljna;
// ostaci u rasprodaji ne zatvaraju prazninu.
function isVacantCategory(input) {
  return input.producers !== undefined && Number(input.producers) === 0 && Boolean(input.supply?.severe);
}

// Ozbiljna nestasica uz premalo proizvodjaca (REQ-SW-774); firme koje vec pripremaju ulazak broje se kao proizvodjaci,
// da sve ne udju u istu kategoriju odjednom.
const UNDERSERVED_MAX_PRODUCERS = 2;

function isUnderservedCategory(input) {
  const producers = Number(input.producers ?? 0);
  return producers > 0 && Boolean(input.supply?.severe) && producers + Number(input.entrants ?? 0) <= UNDERSERVED_MAX_PRODUCERS;
}

// A_c = 0,30 velicina + 0,20 rast + 0,20 nestasica + 0,15 (1 - HHI) + 0,15 signali; zatvoreni deo se oduzima.
function resolveCategoryAttractiveness(input) {
  const size = Math.min(1, Math.max(0, Number(input.sizeShare || 0) * 3));
  const growth = Math.min(1, Math.max(0, (Number(input.growth || 0) + 0.2) / 0.6));
  const shortage = resolveShortageScore(input);
  const competition = resolveCompetitionScore(input);
  const signals = Math.min(1, Math.max(0, Number(input.signal || 0)));
  const raw = 0.3 * size + 0.2 * growth + 0.2 * shortage + 0.15 * competition + 0.15 * signals;
  return Number((raw * (1 - Math.min(1, Math.max(0, Number(input.closedShare || 0))))).toFixed(4));
}

function resolveCategoryCapability({ entryLevel, freeCash, entryCost }) {
  const knowledge = Math.min(1, Number(entryLevel || 0) / 0.5);
  const money = Number(entryCost) > 0 ? Math.min(1, Number(freeCash || 0) / Number(entryCost)) : 0;
  return Number((0.6 * knowledge + 0.4 * money).toFixed(4));
}

// Zetva (REQ-SW-186): udeo firme u 8 poteza ispod 5%, bez ugovornog rada i projekta, svi proizvodi uspavani.
function shouldHarvestCategory({ share, hasContractWork, hasActiveProject, products }) {
  if (hasContractWork || hasActiveProject || Number(share || 0) >= DORMANCY_RULES.harvestShare) return false;
  return (products ?? []).every((product) => product.dormant || ['clearance', 'archived'].includes(product.phase));
}

// Kategorije firme u zetvi iz javnog preseka trzista i sopstvenog stanja.
function resolveHarvestedCategories({ companyId, categories, products, lines, contractOrders, projects }) {
  const own = new Set([...lines.filter((line) => line.state !== 'sold').map((line) => line.category), ...products.map((product) => product.category)]);
  const workCategories = new Set(contractOrders.map((order) => products.find((product) => product.id === order.productId)?.category));
  return new Set([...own].filter((category) => shouldHarvestCategory({
    share: categories[category]?.shares?.[companyId] ?? 0,
    hasContractWork: workCategories.has(category),
    hasActiveProject: projects.some((project) => project.status === 'active' && project.category === category),
    products: products.filter((product) => product.category === category && product.phase !== 'archived')
  })));
}

export {
  PORTFOLIO_LABELS,
  classifyProduct,
  isUnderservedCategory,
  isVacantCategory,
  resolveCategoryAttractiveness,
  resolveCategoryCapability,
  resolveHarvestedCategories,
  resolveHhi,
  shouldHarvestCategory
};
