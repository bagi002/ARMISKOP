import { all, run } from '../../config/database.js';
import { buildInitialParameters } from '../../companies/agentParameterCatalog.js';
import { CAPACITY_RULES, TECH } from '../../companies/companyConstants.js';
import { COMPANY_PROFILES, findCompanyProfile, normalizeGoalWeights } from '../../companies/companyProfiles.js';
import { pickFamily, resolvePreferredFamilyIndex, resolveVersionName } from '../../companies/names/nameRegistry.js';
import { resolveDesignStats, resolveProductLevel, resolveWorkPoints } from '../../companies/productDesignPolicy.js';
import { resolveInvestmentForPoints, resolveReferenceProduct, resolveUnitCost } from '../../companies/productCostPolicy.js';
import { resolveProjectCost } from '../../companies/successorPolicy.js';
import { insertLine, listLines } from '../../repositories/simulationCompanyAssetRepository.js';
import { insertLot } from '../../repositories/simulationCompanyInventoryRepository.js';
import { insertCompany, listCompanies } from '../../repositories/simulationCompanyRepository.js';
import { getMarketPolicy, listUsedFamilies, reserveFamily } from '../../repositories/simulationCompanyMarketRepository.js';
import { insertInitialParameters } from '../../repositories/simulationCompanyParameterRepository.js';
import { insertProduct, upsertCompetency } from '../../repositories/simulationCompanyProductRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { isMarketBuyer, loadBuyerStates, loadTimeline, resolveTotalIncome } from './marketIntelService.js';

// Idempotentna inicijalizacija sedam kompanija (REQ-SW-156, REQ-SW-175).
const MIN_INDUSTRY_INCOME = 400000;
const FAMILY_INDEX_SHIFT = Object.freeze({ premium: 2, standard: 0, economy: -3 });
const inFlight = new Map();

async function resolveIndustryValue(simulationId, factor) {
  const buyers = await loadBuyerStates(simulationId);
  const income = resolveTotalIncome(buyers);
  const budgetProxy = buyers.filter(isMarketBuyer).reduce((sum, buyer) => sum + Math.max(0, buyer.budget), 0) * 0.1;
  return Math.max(MIN_INDUSTRY_INCOME, income > 0 ? income : budgetProxy) * factor;
}

async function seedProduct(context, company, category, position, linePoints, share) {
  const { simulationId, timeline, usedFamilies } = context;
  const techLevel = category === company.profile.primary ? TECH.primary : TECH.secondary;
  const level = resolveProductLevel(techLevel, position);
  const mix = company.profile.mix ?? 'balanced';
  const stats = resolveDesignStats(category, level, mix);
  const preferredIndex = resolvePreferredFamilyIndex(category, company.profile.style, techLevel) + (FAMILY_INDEX_SHIFT[position] ?? 0);
  const family = pickFamily(category, company.profile.style, usedFamilies, { preferredIndex });
  const versionIndex = family.versions.length > 1 ? 1 : 0;
  const draft = { category, ...stats };
  const workPoints = resolveWorkPoints(draft);
  const unitsPerTurn = Math.max(1, Math.floor((linePoints * share) / workPoints));

  usedFamilies.add(family.root);
  await reserveFamily({ simulationId, family: family.root, category, companyId: company.id, style: company.profile.style, turn: timeline.turn });
  const productId = await insertProduct({
    simulationId, companyId: company.id, family: family.root, versionIndex, name: resolveVersionName(family, versionIndex, company.profile.style, category),
    category, ...stats, level, position, mix, phase: 'maturity', productionStatus: 'regular', salesStatus: 'regular',
    forecast: Number((unitsPerTurn * 0.6).toFixed(2)), annualPlan: Math.round(unitsPerTurn * 0.6 * 4), trialUnits: 2,
    launchedTurn: timeline.turn - 8
  });
  await insertLot({
    simulationId, companyId: company.id, productId, quantity: unitsPerTurn, unitCost: resolveUnitCost(draft),
    date: timeline.date, turn: timeline.turn, source: 'seed'
  });
  return unitsPerTurn * resolveUnitCost(draft);
}

async function seedCategory(context, company, category, share) {
  const { simulationId, timeline, perCompanyValue } = context;
  const reference = resolveReferenceProduct(category);
  const points = Math.max(reference.modulePoints * CAPACITY_RULES.minimumModuleShare, (perCompanyValue * share / reference.baseValue) * reference.workPoints);
  await insertLine({ simulationId, companyId: company.id, category, capacityPoints: points, investmentValue: resolveInvestmentForPoints(category, points), createdTurn: timeline.turn - 8 });
  const techLevel = category === company.profile.primary ? TECH.primary : TECH.secondary;
  await upsertCompetency(company.id, { category, techLevel, peakLevel: techLevel, lastActiveTurn: timeline.turn, gains: [] });
  const positions = category === company.profile.primary ? company.profile.positions.primary : company.profile.positions.secondary;
  const uniquePositions = [...new Set(positions)];
  for (const position of uniquePositions) {
    await seedProduct(context, company, category, position, points, 1 / uniquePositions.length);
  }
}

async function seedCompany(context, profile) {
  const { simulationId, timeline, perCompanyValue } = context;
  const shares = { [profile.primary]: 0.7, [profile.secondary]: 0.3 };
  const variableCost = perCompanyValue * 0.7;
  const cash = 2 * variableCost + resolveProjectCost('upgrade', profile.primary);
  const companyId = await insertCompany(simulationId, profile, { goals: normalizeGoalWeights(profile.goals), cash, turn: timeline.turn });
  const company = { id: companyId, profile };
  await insertInitialParameters(companyId, buildInitialParameters(profile.tilt), timeline.turn);

  for (const [category, share] of Object.entries(shares)) {
    await seedCategory(context, company, category, share);
  }
}

// Stari genericki katalog se arhivira; kupljeno naoruzanje i istorija ostaju netaknuti.
async function archiveLegacyMarket(simulationId, timeline) {
  await run(
    `UPDATE simulation_market_weapons SET is_withdrawn = 1, withdrawn_year = ?, withdrawn_month = ?,
       withdrawal_reason = 'Zamenjeno kompanijskom ponudom' WHERE simulation_id = ? AND is_withdrawn = 0;`,
    [timeline.year, timeline.month, simulationId]
  );
}

async function categoriesByCompany(simulationId) {
  const map = new Map();
  for (const line of await listLines(simulationId)) {
    if (!map.has(line.companyId)) map.set(line.companyId, new Set());
    map.get(line.companyId).add(line.category);
  }
  return map;
}

async function hasMissingProfileCategories(simulationId) {
  const byCompany = await categoriesByCompany(simulationId);
  for (const company of await listCompanies(simulationId)) {
    const profile = findCompanyProfile(company.code);
    if (!profile) continue;
    const cats = byCompany.get(company.id) ?? new Set();
    if (!cats.has(profile.primary) || !cats.has(profile.secondary)) return true;
  }
  return false;
}

// Postojece simulacije dobijaju liniju/proizvode za kategorije koje je profil naknadno uveo (npr. puske).
async function backfillProfileCategories(simulationId, context) {
  const byCompany = await categoriesByCompany(simulationId);
  let changed = false;
  for (const company of await listCompanies(simulationId)) {
    const profile = findCompanyProfile(company.code);
    if (!profile) continue;
    const cats = byCompany.get(company.id) ?? new Set();
    const shares = { [profile.primary]: 0.7, [profile.secondary]: 0.3 };
    const seeded = { id: company.id, profile };
    for (const [category, share] of Object.entries(shares)) {
      if (cats.has(category)) continue;
      await seedCategory(context, seeded, category, share);
      cats.add(category);
      changed = true;
    }
  }
  return changed;
}

// Poziva se unutar transakcije; seed se izvrsava samo za profile koji jos ne postoje.
async function seedSimulationCompanies(simulationId) {
  const existing = new Set((await listCompanies(simulationId)).map((company) => company.code));
  const missing = COMPANY_PROFILES.filter((profile) => !existing.has(profile.code));
  const timeline = await loadTimeline(simulationId);
  const policy = await getMarketPolicy(simulationId);
  const industryValue = await resolveIndustryValue(simulationId, policy.industryFactor);
  const usedFamilies = new Set((await listUsedFamilies(simulationId)).map((entry) => entry.family));
  const context = { simulationId, timeline, usedFamilies, perCompanyValue: industryValue / COMPANY_PROFILES.length };

  let changed = false;
  for (const profile of missing) {
    await seedCompany(context, profile);
    changed = true;
  }
  if (await backfillProfileCategories(simulationId, context)) changed = true;
  if (changed) await archiveLegacyMarket(simulationId, timeline);
  return changed;
}

async function countCompanies(simulationId) {
  const [row] = await all('SELECT COUNT(*) AS total FROM simulation_companies WHERE simulation_id = ?;', [simulationId]);
  return Number(row?.total ?? 0);
}

// Van transakcije: serijalizovan seed po simulaciji (paralelni zahtevi ne prave duplikate).
async function ensureSimulationCompanies(simulationId) {
  const count = await countCompanies(simulationId);
  const needsWork = count < COMPANY_PROFILES.length || (count > 0 && await hasMissingProfileCategories(simulationId));
  if (!needsWork) return;
  if (!inFlight.has(simulationId)) {
    inFlight.set(simulationId, withTransaction(() => seedSimulationCompanies(simulationId)).finally(() => inFlight.delete(simulationId)));
  }
  await inFlight.get(simulationId);
}

export { ensureSimulationCompanies, seedSimulationCompanies };
