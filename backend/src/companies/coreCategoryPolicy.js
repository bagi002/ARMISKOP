import { TECH } from './companyConstants.js';
import { findCompanyProfile } from './companyProfiles.js';
import { resolveLineMaintenance, resolveSupportCost } from './productCostPolicy.js';

// Kategorije koje firma ne napusta (REQ-SW-1490): glavna iz misije i svaka u kojoj je posljednji proizvodjac.
const LIVE_PHASES = new Set(['trial', 'growth', 'maturity', 'decline']);

function isStanding(line) {
  return line.state !== 'sold';
}

function resolvePrimaryCategory(company) {
  return findCompanyProfile(company?.code)?.primary ?? null;
}

function resolveKeptCategories(company, lines) {
  const kept = new Set([resolvePrimaryCategory(company)].filter(Boolean));
  for (const line of lines.filter((entry) => entry.companyId === company.id && isStanding(entry))) {
    if (!lines.some((other) => other.companyId !== company.id && other.category === line.category && isStanding(other))) kept.add(line.category);
  }
  return kept;
}

// Linija kategorije koju bez narudzbi drze mali izvoz i remont: najveca koja nije u izgradnji ni prodata.
function resolveUpkeepLine(company, lines, category = resolvePrimaryCategory(company)) {
  return lines.filter((line) => line.companyId === company.id && line.category === category && ['active', 'idle', 'mothballed'].includes(line.state))
    .reduce((best, line) => (!best || line.capacityPoints > best.capacityPoints ? line : best), null);
}

function resolveCategoryUpkeep(company, lines, category) {
  const line = resolveUpkeepLine(company, lines, category);
  const owned = lines.filter((entry) => entry.companyId === company.id && entry.category === category);
  const hasWork = owned.some((entry) => entry.state === 'building' || (entry.state === 'active' && Number(entry.idleTurns) === 0));
  if (!line || hasWork) return 0;
  return resolveLineMaintenance(line) + resolveSupportCost(line.category, 'stock', line.investmentValue);
}

// Prihod od izvoza i remonta pokriva odrzavanje po jedne linije i podrsku modela na njoj, nikad vise (REQ-SW-1490).
// Vazi za glavnu kategoriju i za onu u kojoj je firma posljednji proizvodjac, jer je ne smije zatvoriti.
function resolveExportIncome(company, lines) {
  return [...resolveKeptCategories(company, lines)].reduce((sum, category) => sum + resolveCategoryUpkeep(company, lines, category), 0);
}

// Remont odrzava znanje glavne kategorije na pocetnom nivou dok linija postoji.
function resolveKnowledgeFloor(company, lines, category) {
  return resolveUpkeepLine(company, lines)?.category === category ? TECH.primary : TECH.entryFloor;
}

// Najnoviji model u kategoriji koju firma ne napusta ostaje u ponudi dok ne dobije nasljednika.
function markLastModels(products, companies, lines) {
  const lastIds = new Set(companies.flatMap((company) => [...resolveKeptCategories(company, lines)].map((category) => products
    .filter((product) => product.companyId === company.id && product.category === category && LIVE_PHASES.has(product.phase) && product.productionStatus !== 'stopped')
    .reduce((newest, product) => (!newest || product.launchedTurn > newest.launchedTurn || (product.launchedTurn === newest.launchedTurn && product.level > newest.level) ? product : newest), null)?.id)));
  return products.map((product) => ({ ...product, isLastModel: lastIds.has(product.id) }));
}

export { markLastModels, resolveExportIncome, resolveKeptCategories, resolveKnowledgeFloor, resolvePrimaryCategory, resolveUpkeepLine };
