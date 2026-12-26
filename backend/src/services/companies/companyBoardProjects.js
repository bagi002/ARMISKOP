import { CAPACITY_RULES } from '../../companies/companyConstants.js';
import { resolveExperimentMetric } from '../../companies/agent/policyExperimentPolicy.js';
import { resolveReferenceProduct } from '../../companies/productCostPolicy.js';
import { applyTechGain, resolveResearchGain } from '../../companies/technologyPolicy.js';
import { findCompany, recordLedger, updateCompany } from '../../repositories/simulationCompanyRepository.js';
import { insertLine, insertProject } from '../../repositories/simulationCompanyAssetRepository.js';
import { insertAnnouncement } from '../../repositories/simulationCompanyMarketRepository.js';
import { insertExperiment, setEstimate } from '../../repositories/simulationCompanyMemoryRepository.js';
import { updateParameter } from '../../repositories/simulationCompanyParameterRepository.js';
import { upsertCompetency } from '../../repositories/simulationCompanyProductRepository.js';
import { resolveExperimentMetrics } from './companyExperimentMetrics.js';
import { sellLine } from './companyLineSales.js';
import { nameEntryModel, nameProjectModel } from './modelNamingService.js';

// Kapitalne i razvojne odluke agenta (REQ-SW-167): placaju se odmah, traju, najavljuju se javno.
async function payFromCash(context, companyId, amount, entryType, note) {
  const company = await findCompany(context.simulationId, companyId);
  if (!company || company.cash + 1e-6 < amount) throw new Error('Firma nema dovoljno novca za ovu odluku.');
  await recordLedger({ simulationId: context.simulationId, companyId, turn: context.timeline.turn, entryType, amount: -amount, note });
}

async function startLineInvestment(context, company, option) {
  const turn = context.timeline.turn;
  await payFromCash(context, company.id, option.investment, 'investment', `Proširenje ${option.category}`);
  const readyTurn = turn + CAPACITY_RULES.preparationTurns + 1;
  const lineId = await insertLine({ simulationId: context.simulationId, companyId: company.id, category: option.category, capacityPoints: option.addPoints, state: 'building', investmentValue: option.investment, readyTurn, createdTurn: turn });
  const categoryPoints = context.lines.filter((line) => line.companyId === company.id && line.category === option.category && line.state !== 'sold').reduce((sum, line) => sum + line.capacityPoints, 0);
  if (option.addPoints >= categoryPoints * 0.1) {
    await insertAnnouncement({ simulationId: context.simulationId, companyId: company.id, category: option.category, kind: 'expansion', expectedTurn: readyTurn, createdTurn: turn });
  }
  await setEstimate(company.id, `expect:line:${lineId}`, {
    category: option.category, expectedUnitsPerTurn: option.addUnitsPerTurn, startTurn: readyTurn, horizonTurn: readyTurn + 8
  }, turn);
}

// Unapredjenje izrade nema novi model; ostali projekti odmah dobijaju naziv modela koji ce izaci (REQ-SW-1488).
async function planDevelopment(context, company, option, base) {
  if (option.projectType === 'process') return { projectType: 'process', naming: null };
  return nameProjectModel(context, company, { projectType: option.projectType, category: option.category, base, launchTurn: option.readyTurn });
}

async function startDevelopment(context, company, option) {
  const turn = context.timeline.turn;
  const base = context.productViews.find((product) => product.id === option.baseProductId);
  await payFromCash(context, company.id, option.cost, 'development', `Razvoj (${option.projectType}) ${option.baseProductName}`);
  const { projectType, naming } = await planDevelopment(context, company, option, base);
  const projectId = await insertProject({
    simulationId: context.simulationId, companyId: company.id, projectType, category: option.category,
    baseProductId: option.baseProductId, cost: option.cost, startTurn: turn, readyTurn: option.readyTurn,
    details: { position: base?.position ?? 'standard', launchStrategy: projectType === 'economy' ? 'penetration' : 'neutral', ...(naming ? { naming } : {}), ...(option.design ?? {}) }
  });
  if (projectType === 'family' || projectType === 'special') {
    await insertAnnouncement({ simulationId: context.simulationId, companyId: company.id, category: option.category, kind: 'family', position: base?.position ?? 'standard', expectedTurn: option.readyTurn, createdTurn: turn });
  }
  if (projectType === 'process') return;
  await setEstimate(company.id, `expect:project:${projectId}`, {
    category: option.category, expectedUnitsPerTurn: Math.max(0.5, base?.forecast ?? 1), startTurn: option.readyTurn, horizonTurn: option.readyTurn + 8
  }, turn);
}

// Preusmeravanje (REQ-SW-188): linije iz kategorija u zetvi prodaju se pre placanja ulaska, najvise koliko treba.
async function sellPivotLines(context, company, option) {
  for (const entry of option.salvageLines ?? []) {
    if (!(await sellLine(context, entry.lineId))) continue;
    await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'line_sale', amount: entry.salvage, referenceType: 'line', referenceId: entry.lineId, note: `Prodaja linije radi ulaska u ${option.category}` });
  }
}

async function enterCategory(context, company, option) {
  const turn = context.timeline.turn;
  await sellPivotLines(context, company, option);
  await payFromCash(context, company.id, option.cost, 'development', `Ulazak u kategoriju ${option.category}`);
  // Model za tender dobija naziv uz ugovor, prema uslovima narucioca.
  const naming = option.tenderBidId ? null : await nameEntryModel(context, company, { category: option.category, launchTurn: turn + option.turns });
  const projectId = await insertProject({
    simulationId: context.simulationId, companyId: company.id, projectType: 'category', category: option.category,
    linePoints: resolveReferenceProduct(option.category).modulePoints * CAPACITY_RULES.entryModuleShare, cost: option.cost,
    startTurn: turn, readyTurn: turn + option.turns,
    details: { entryLevel: option.entryLevel, sourceCategory: option.sourceCategory, ...(option.tenderBidId ? { tenderBidId: option.tenderBidId } : { naming }) }
  });
  await updateCompany(company.id, { lastCategoryEntryTurn: turn });
  await insertAnnouncement({ simulationId: context.simulationId, companyId: company.id, category: option.category, kind: 'category', expectedTurn: turn + option.turns, createdTurn: turn });
  return projectId;
}

// Poseban model po uslovima tendera (REQ-SW-1485) javno je najavljen kao nova porodica firme.
async function startSpecialModel(context, company, option) {
  const turn = context.timeline.turn;
  const readyTurn = turn + option.turns;
  await payFromCash(context, company.id, option.cost, 'development', `Razvoj posebnog modela za tender (${option.category})`);
  const projectId = await insertProject({
    simulationId: context.simulationId, companyId: company.id, projectType: 'special', category: option.category, cost: option.cost, startTurn: turn, readyTurn,
    details: { tenderBidId: option.tenderBidId, level: option.level, mix: option.mix, position: option.position }
  });
  await insertAnnouncement({ simulationId: context.simulationId, companyId: company.id, category: option.category, kind: 'family', position: option.position, expectedTurn: readyTurn, createdTurn: turn });
  return projectId;
}

async function allocateResearch(context, company, option) {
  const turn = context.timeline.turn;
  const competency = context.competencies.find((entry) => entry.companyId === company.id && entry.category === option.category);
  if (!competency) throw new Error('Firma nema kompetenciju u ovoj kategoriji.');
  await payFromCash(context, company.id, option.amount, 'research', `Bazno istraživanje ${option.category}`);
  const gain = resolveResearchGain(competency.techLevel, option.amount, resolveReferenceProduct(option.category).quarterCost);
  const updated = applyTechGain(competency, gain, turn);
  await upsertCompetency(company.id, updated);
  competency.techLevel = updated.techLevel;
  competency.gains = updated.gains;
}

async function startExperiment(context, company, option, value, reason) {
  const turn = context.timeline.turn;
  const metrics = await resolveExperimentMetrics(context, company);
  await insertExperiment({
    companyId: company.id, paramKey: option.paramKey, oldValue: option.currentValue, newValue: Number(value), hypothesis: String(reason ?? '').slice(0, 300),
    baseline: resolveExperimentMetric(option.paramKey, metrics), baselineScore: metrics.goalScore, startTurn: turn, endTurn: turn + 4
  });
  await updateParameter(company.id, option.paramKey, { value: Number(value), source: 'experiment', reason: String(reason ?? 'Eksperiment politike').slice(0, 300), turn });
}

export { allocateResearch, enterCategory, startDevelopment, startExperiment, startLineInvestment, startSpecialModel };
