import { ABSOLUTE_SHARE } from '../../../../shared/weapons/weaponLimits.js';
import { CAPACITY_RULES } from '../../companies/companyConstants.js';
import { findFamilyEntry, pickFamily, resolvePreferredFamilyIndex, resolveVariantName, resolveVersionName, listFamilies } from '../../companies/names/nameRegistry.js';
import { resolveDesignStats, resolveProductLevel } from '../../companies/productDesignPolicy.js';
import { resolveInvestmentForPoints, resolveReferenceProduct, resolveTrialUnits, resolveUnitCost } from '../../companies/productCostPolicy.js';
import { applyTechGain, resolveFamilyGain, resolveUpgradeGain } from '../../companies/technologyPolicy.js';
import { insertLine, insertOrder, updateProject } from '../../repositories/simulationCompanyAssetRepository.js';
import { closeAnnouncements, listUsedFamilies, reserveFamily } from '../../repositories/simulationCompanyMarketRepository.js';
import { insertProduct, upsertCompetency } from '../../repositories/simulationCompanyProductRepository.js';
import { createTenderContract, startTenderProduction } from './turnTenderContracts.js';

// Zavrsetak razvojnih projekata i ulazaka u kategoriju (REQ-SW-167): razvoj je predvidiv.
const SPECIALIZED_MIX = Object.freeze({ balanced: 'defense', defense: 'attack', attack: 'defense', health: 'defense' });

function nextVersionIndex(context, companyId, family) {
  const versions = context.products.filter((product) => product.companyId === companyId && product.family === family && product.variant === 'base');
  return versions.reduce((max, product) => Math.max(max, product.versionIndex), -1) + 1;
}

async function resolveProjectName(context, company, project, base, techLevel) {
  const style = company.style;
  if (project.projectType === 'economy' || project.projectType === 'specialized') {
    return { family: base.family, versionIndex: base.versionIndex, name: resolveVariantName(base.name, project.projectType) };
  }
  if (project.projectType === 'upgrade') {
    const versionIndex = nextVersionIndex(context, company.id, base.family);
    return { family: base.family, versionIndex, name: resolveVersionName(findFamilyEntry(base.category, style, base.family), versionIndex, style, base.category) };
  }
  const used = new Set((await listUsedFamilies(context.simulationId)).map((entry) => entry.family));
  const baseIndex = listFamilies(project.category, style).findIndex((entry) => entry.root === base?.family);
  const family = pickFamily(project.category, style, used, { preferredIndex: resolvePreferredFamilyIndex(project.category, style, techLevel), minIndex: baseIndex });
  await reserveFamily({ simulationId: context.simulationId, family: family.root, category: project.category, companyId: company.id, style, turn: context.timeline.turn });
  const versionIndex = family.versions.length > 1 ? 1 : 0;
  return { family: family.root, versionIndex, name: resolveVersionName(family, versionIndex, style, project.category) };
}

function resolveDesign(project, base, techLevel) {
  if (project.projectType === 'economy') return { position: 'economy', mix: base.mix, level: resolveProductLevel(techLevel, 'economy') };
  if (project.projectType === 'specialized') return { position: base.position, mix: SPECIALIZED_MIX[base.mix] ?? 'defense', level: base.level };
  if (project.projectType === 'special') return { position: project.details.position ?? 'premium', mix: project.details.mix ?? 'balanced', level: project.details.level };
  const position = project.details.position ?? base?.position ?? 'standard';
  return { position, mix: base?.mix ?? 'balanced', level: Math.max(resolveProductLevel(techLevel, position), isReplacement(project) ? Number(base?.level ?? 0) : 0) };
}

function isReplacement(project) {
  return project.projectType === 'upgrade' || project.projectType === 'family';
}

// Nova verzija i porodica nisu slabije od modela koji zamjenjuju, ni kad je on radjen iznad znanja firme (REQ-SW-1486).
function resolveLaunchStats(project, base, design) {
  if (project.projectType === 'special') return resolveDesignStats(project.category, design.level, design.mix, { ceiling: ABSOLUTE_SHARE });
  const stats = resolveDesignStats(project.category, design.level, design.mix);
  if (!base || !isReplacement(project)) return stats;
  return Object.fromEntries(Object.entries(stats).map(([key, value]) => [key, Math.max(value, Number(base[key]))]));
}

async function launchProduct(context, company, project, base, techLevel, linePoints) {
  const design = resolveDesign(project, base, techLevel);
  const stats = resolveLaunchStats(project, base, design);
  const naming = await resolveProjectName(context, company, project, base, techLevel);
  const draft = { category: project.category, ...stats };
  const trialUnits = resolveTrialUnits(draft, linePoints);
  const productId = await insertProduct({
    simulationId: context.simulationId, companyId: company.id, ...naming, variant: ['economy', 'specialized'].includes(project.projectType) ? project.projectType : 'base',
    category: project.category, ...stats, ...design, phase: 'trial', productionStatus: 'trial', forecast: Number(((base?.forecast ?? 1) * 0.5).toFixed(2)),
    trialUnits, launchStrategy: project.details.launchStrategy ?? (design.position === 'premium' ? 'skimming' : design.position === 'economy' ? 'penetration' : 'neutral'),
    launchedTurn: context.timeline.turn, predecessorId: base?.id ?? null
  });
  await insertOrder({ simulationId: context.simulationId, companyId: company.id, productId, quantity: trialUnits, unitCost: resolveUnitCost(draft), createdTurn: context.timeline.turn });
  return productId;
}

async function completeProject(context, company, project) {
  const base = context.productViews.find((product) => product.id === project.baseProductId) ?? null;
  const competency = context.competencies.find((entry) => entry.companyId === company.id && entry.category === project.category)
    ?? { category: project.category, techLevel: 0, peakLevel: 0, lastActiveTurn: context.timeline.turn, gains: [] };
  let updated = competency;
  let linePoints = context.lines.filter((line) => line.companyId === company.id && line.category === project.category && line.state !== 'sold')
    .reduce((sum, line) => sum + line.capacityPoints, 0);

  if (project.projectType === 'upgrade') updated = applyTechGain(competency, resolveUpgradeGain(competency.techLevel), context.timeline.turn);
  if (project.projectType === 'family' || project.projectType === 'special') updated = applyTechGain(competency, resolveFamilyGain(competency.techLevel), context.timeline.turn);
  if (project.projectType === 'category') {
    updated = { ...competency, techLevel: Math.max(competency.techLevel, project.details.entryLevel), peakLevel: Math.max(competency.peakLevel, project.details.entryLevel), lastActiveTurn: context.timeline.turn };
    const reference = resolveReferenceProduct(project.category);
    linePoints = reference.modulePoints * CAPACITY_RULES.entryModuleShare;
    await insertLine({ simulationId: context.simulationId, companyId: company.id, category: project.category, capacityPoints: linePoints, investmentValue: resolveInvestmentForPoints(project.category, linePoints), createdTurn: context.timeline.turn });
  }
  await upsertCompetency(company.id, { ...updated, lastActiveTurn: context.timeline.turn });

  // Ugovor sa tendera vec ima model u razvoju (REQ-SW-297); ostali projekti lansiraju novi model.
  const tenderProductId = project.details.tenderBidId ? await startTenderProduction(context, company, project) : null;
  const productId = tenderProductId ?? await launchProduct(context, company, { ...project, details: { ...project.details, position: project.projectType === 'category' ? 'standard' : project.details.position } }, base, updated.techLevel, linePoints);
  await updateProject(project.id, { status: 'done', resultProductId: productId });
  await closeAnnouncements(company.id, project.category, project.projectType === 'category' ? 'category' : 'family');
  if (project.details.tenderBidId && !tenderProductId) await createTenderContract(context, company, project, productId);
}

async function processProjects(context) {
  const due = context.projects.filter((project) => project.status === 'active' && project.readyTurn <= context.timeline.turn);
  for (const project of due.sort((left, right) => left.id - right.id)) {
    const company = context.companies.find((entry) => entry.id === project.companyId);
    if (company) await completeProject(context, company, project);
  }
}

export { processProjects, resolveProjectName };
