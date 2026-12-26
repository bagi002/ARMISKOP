import { COMPANY_CATEGORIES, TECH } from '../../companies/companyConstants.js';
import { listReachDesigns, resolveReachStats } from '../../companies/specialModelPolicy.js';
import { resolveCategoryEntry } from '../../companies/technologyPolicy.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { listCategoryLines } from './companyCapacityView.js';
import { loadIndustryContext } from './companyContextService.js';
import { ensureSimulationCompanies } from './companySeedService.js';
import { INACTIVE_COMPANY_STATUSES } from './tenderBidService.js';

// Sta se na tenderu sada moze dobiti (REQ-SW-1483): najjaci model na marketu i najjaci model koji neka firma moze
// razviti. Granica i apsolutni maksimum su pravilo igre i racunaju se iz shared/weapons/weaponLimits.js.
function pickStrongest(entries) {
  return entries.reduce((best, entry) => (!best || entry.points > best.points ? entry : best), null);
}

function listMarketModels(context, category) {
  const names = new Map(context.companies.map((company) => [company.id, company.name]));
  return context.productViews.filter((product) => product.category === category && product.available).map((product) => ({
    productId: product.id, name: product.name, companyName: names.get(product.companyId) ?? '', attack: product.attack, defense: product.defense,
    health: product.health, points: product.combatPoints
  }));
}

function resolveTechLevel(context, company, category) {
  const competencies = context.competencies.filter((entry) => entry.companyId === company.id);
  if (listCategoryLines(context, company.id, category).length === 0) return resolveCategoryEntry(competencies, category).level;
  return Math.max(TECH.entryFloor, Number(competencies.find((entry) => entry.category === category)?.techLevel ?? 0));
}

// Doseg raste samo sa znanjem, pa najznanija firma odredjuje dokle se sada moze.
function resolveReach(context, category) {
  const leader = context.companies.filter((company) => company.status !== 'crisis' && !INACTIVE_COMPANY_STATUSES.has(company.status))
    .map((company) => ({ companyName: company.name, techLevel: resolveTechLevel(context, company, category) }))
    .reduce((best, entry) => (!best || entry.techLevel > best.techLevel ? entry : best), null);
  if (!leader) return null;
  return { companyName: leader.companyName, ...resolveReachStats(category, leader.techLevel), designs: listReachDesigns(category, leader.techLevel) };
}

async function getTenderLimits(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  await ensureSimulationCompanies(simulationId);
  const context = await loadIndustryContext(simulationId);
  return Object.fromEntries(COMPANY_CATEGORIES.map((category) => {
    const models = listMarketModels(context, category);
    return [category, { models, best: pickStrongest(models), reach: resolveReach(context, category) }];
  }));
}

export { getTenderLimits };
