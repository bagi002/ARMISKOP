import { CAPACITY_RULES } from '../../companies/companyConstants.js';
import { resolveLaunchDesign } from '../../companies/launchDesignPolicy.js';
import { MAX_PROCESS_LEVEL, resolveInheritedProcess } from '../../companies/processPolicy.js';
import { resolveInvestmentForPoints, resolveReferenceProduct, resolveTrialUnits, resolveUnitCost } from '../../companies/productCostPolicy.js';
import { applyTechGain, resolveFamilyGain, resolveUpgradeGain } from '../../companies/technologyPolicy.js';
import { insertLine, insertOrder, updateProject } from '../../repositories/simulationCompanyAssetRepository.js';
import { closeAnnouncements } from '../../repositories/simulationCompanyMarketRepository.js';
import { insertProduct, updateProduct, upsertCompetency } from '../../repositories/simulationCompanyProductRepository.js';
import { nameProjectModel } from '../companies/modelNamingService.js';
import { createTenderContract, startTenderProduction } from './turnTenderContracts.js';

// Zavrsetak razvojnih projekata i ulazaka u kategoriju (REQ-SW-167): razvoj je predvidiv.
const PROJECT_VARIANTS = new Set(['economy', 'specialized']);

// Naziv je odredjen na pocetku projekta (REQ-SW-1488); projekat pokrenut ranije dobija ga sada.
async function resolveProjectModel(context, company, project, base) {
  if (project.details.naming) return { projectType: project.projectType, naming: project.details.naming };
  return nameProjectModel(context, company, { projectType: project.projectType, category: project.category, base, launchTurn: context.timeline.turn });
}

async function launchProduct(context, company, project, base, techLevel, linePoints) {
  const { naming } = await resolveProjectModel(context, company, project, base);
  const { design, stats } = resolveLaunchDesign({ ...project, role: naming.role }, base, techLevel);
  const draft = { category: project.category, ...stats };
  const trialUnits = resolveTrialUnits(draft, linePoints);
  const productId = await insertProduct({
    simulationId: context.simulationId, companyId: company.id, ...naming, variant: PROJECT_VARIANTS.has(project.projectType) ? project.projectType : 'base',
    category: project.category, ...stats, ...design, phase: 'trial', productionStatus: 'trial', forecast: Number(((base?.forecast ?? 1) * 0.5).toFixed(2)),
    trialUnits, launchStrategy: project.details.launchStrategy ?? (design.position === 'premium' ? 'skimming' : design.position === 'economy' ? 'penetration' : 'neutral'),
    launchedTurn: context.timeline.turn, predecessorId: base?.id ?? null, processLevel: resolveInheritedProcess(base)
  });
  await insertOrder({ simulationId: context.simulationId, companyId: company.id, productId, quantity: trialUnits, unitCost: resolveUnitCost(draft), createdTurn: context.timeline.turn });
  return productId;
}

// Unapredjenje izrade ne donosi novi model, nego trajno snizava trosak postojeceg (REQ-SW-1491).
async function completeProcessProject(project, base) {
  if (base) await updateProduct(base.id, { processLevel: Math.min(MAX_PROCESS_LEVEL, base.processLevel + 1) });
  await updateProject(project.id, { status: 'done', resultProductId: base?.id ?? null });
}

async function completeProject(context, company, project) {
  const base = context.productViews.find((product) => product.id === project.baseProductId) ?? null;
  if (project.projectType === 'process') return completeProcessProject(project, base);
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

export { processProjects };
