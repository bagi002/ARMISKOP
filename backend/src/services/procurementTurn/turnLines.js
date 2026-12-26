import { resolveLineStateTransition } from '../../companies/capacityPolicy.js';
import { CAPACITY_RULES } from '../../companies/companyConstants.js';
import { resolveUpkeepLine } from '../../companies/coreCategoryPolicy.js';
import { updateLine } from '../../repositories/simulationCompanyAssetRepository.js';
import { recordLedger } from '../../repositories/simulationCompanyRepository.js';
import { resolveCompanyHarvest } from '../companies/companyHarvestView.js';

// Stanja proizvodnih linija na kraju poteza (REQ-SW-166, REQ-SW-186).
// Konzervisana linija se ponovo pokrece kada stigne posao: 5% investicije i dva poteza pripreme.
async function reactivateLine(context, company, line) {
  await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'maintenance',
    amount: -line.investmentValue * CAPACITY_RULES.reactivationShare, referenceType: 'line', referenceId: line.id, note: 'Reaktivacija konzervisane linije' });
  await updateLine(line.id, { state: 'building', readyTurn: context.timeline.turn + 2, idleTurns: 0 });
}

// Linije cekaju poseban model u razvoju i ugovorne naloge nastale ovog poteza, umjesto da se konzervisu
// neposredno prije posla (REQ-SW-1486).
function listAwaitedCategories(context, company) {
  const projects = context.projects.filter((project) => project.companyId === company.id && project.status === 'active' && project.projectType === 'special');
  const orders = context.orders.filter((order) => order.companyId === company.id && order.contractBatchId && order.createdTurn === context.timeline.turn);
  return new Set([
    ...projects.map((project) => project.category),
    ...orders.map((order) => context.productViews.find((product) => product.id === order.productId)?.category)
  ]);
}

// newStockCategories: kategorije sa planiranim nalogom za zalihu posle ovog poteza (nezapoceti nalozi su preplanirani).
async function operateLines(context, company, newStockCategories) {
  const openCategories = new Set(context.orders
    .filter((order) => order.companyId === company.id && (order.contractBatchId || order.completed > 0 || order.carriedWork > 0))
    .map((order) => context.productViews.find((product) => product.id === order.productId)?.category));
  newStockCategories.forEach((category) => openCategories.add(category));
  const awaitedCategories = listAwaitedCategories(context, company);
  awaitedCategories.forEach((category) => openCategories.add(category));
  const harvested = resolveCompanyHarvest(context, company.id);
  // Glavnu liniju bez narudzbi drze izvoz i remont, pa se ne konzervise (REQ-SW-1490).
  const upkeepLineId = resolveUpkeepLine(company, context.lines)?.id;
  // Konzervisana linija koja se ne reaktivira i dalje broji poteze bez posla (REQ-SW-186).
  for (const line of context.lines.filter((entry) => entry.companyId === company.id && entry.state === 'mothballed')) {
    const workable = context.lines.some((other) => other.companyId === company.id && other.category === line.category && ['active', 'idle', 'building'].includes(other.state));
    if (openCategories.has(line.category) && !workable && company.status !== 'crisis') await reactivateLine(context, company, line);
    else if (line.id === upkeepLineId && !workable) await updateLine(line.id, { state: 'idle' });
    else await updateLine(line.id, { idleTurns: line.idleTurns + 1 });
  }
  for (const line of context.lines.filter((entry) => entry.companyId === company.id && ['active', 'idle'].includes(entry.state))) {
    // Linija koja ovog poteza nije radila ne racuna se kao zauzeta samo zato sto kategorija ima posla (REQ-SW-223).
    const next = resolveLineStateTransition(line, {
      hasWork: openCategories.has(line.category) && Number(line.idleTurns) === 0, idleTurns: line.idleTurns, harvesting: harvested.has(line.category), inCrisis: company.status === 'crisis',
      isAwaited: awaitedCategories.has(line.category) || line.id === upkeepLineId
    });
    if (next !== line.state) await updateLine(line.id, { state: next });
  }
}

export { operateLines };
