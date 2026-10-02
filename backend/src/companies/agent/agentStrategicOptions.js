import { CAPACITY_RULES, CATEGORY_ENTRY_COOLDOWN_TURNS, COMPANY_CATEGORIES, MAX_PARALLEL_PROJECTS } from '../companyConstants.js';
import { buildExpansionOption, resolveGrowthRoom } from '../capacityPolicy.js';
import { resolveReferenceProduct } from '../productCostPolicy.js';
import { resolveCategoryAttractiveness, resolveCategoryCapability } from '../portfolioPolicy.js';
import { chooseSuccessorType, resolveProjectCost, resolveProjectTurns, resolveProjectedTech } from '../successorPolicy.js';
import { resolveCategoryEntry, resolveResearchGain } from '../technologyPolicy.js';
import { countProductionPortfolio, lineOptions, resolvePivotSalvage } from './agentAssetOptions.js';
import { resolveOptionUtility } from './agentGoals.js';

const percent = (value) => `${Math.round(Number(value) * 100)}%`;
const CATEGORY_ENTRY_RISK = Object.freeze({ base: 0.1, costWeight: 0.2 });
// Istrazivanje ima smisla dok T nije daleko ispred proizvoda; dalje prednost ima razvoj (REQ-SW-199).
const RESEARCH_MAX_TECH_LEAD = 0.15;

// Usko grlo kategorije: rasprodaja ili zaostatak, ili planirano opterecenje linija iznad ciljne iskoriscenosti uz rast traznje.
// Zaostatak je usko grlo tek kada novi kupac ceka bar BACKLOG_LEAD_TURNS do prve proizvodnje (REQ-SW-202).
const BACKLOG_LEAD_TURNS = 3;
function resolveBottleneck(snapshot, category, products, categoryPoints, params) {
  const shortage = products.find((product) => Number(product.soldOutTurns) >= 3
    || (Number(product.backlogTurns) >= 2 && Number(product.leadTimeTurns ?? 0) >= BACKLOG_LEAD_TURNS));
  if (shortage) {
    const reason = Number(shortage.soldOutTurns) >= 3
      ? `${shortage.name} rasprodat ${shortage.soldOutTurns} poteza`
      : `${shortage.name}: ugovoreni zaostatak ${Number(shortage.backlogTurns).toFixed(1)} poteza rada`;
    return { product: shortage, reason };
  }
  const requested = products.find((product) => Number(product.demandBoost) > 0
    && Number(product.forecast || 0) + Number(product.demandBoost) > Number(product.unitsPerTurn || 0) * params.targetUtilization);
  if (requested) return { product: requested, reason: `${requested.name}: neispunjena traznja ${requested.unmetDemand4} kom. iz ${requested.demandSignalCount} signala kupaca` };
  const load = products.reduce((sum, product) => sum + Number(product.forecast || 0) * Number(product.workPoints || 0), 0);
  const utilization = categoryPoints > 0 ? load / categoryPoints : 0;
  const stats = snapshot.market.categories[category] ?? {};
  if (utilization < params.targetUtilization || Number(stats.ordersLast4 || 0) <= Number(stats.ordersPrev4 || 0)) return null;
  const busiest = [...products].sort((left, right) => right.forecast * right.workPoints - left.forecast * left.workPoints)[0];
  return busiest ? { product: busiest, reason: `opterecenje linija ${percent(utilization)} (cilj ${percent(params.targetUtilization)}) uz rast traznje` } : null;
}

// Strateske opcije sjednice uprave (plan 6.4, 6.6, 6.8, 5.4): pravila racunaju brojke i korisnost, agent bira po parametrima firme.
function investmentOptions(snapshot, params, weights) {
  const options = [];
  const growthRoom = resolveGrowthRoom(snapshot.lines, snapshot.turn);
  // Usko grlo traje dok nova linija ne proradi; sledece prosirenje tek posle nje (REQ-SW-202).
  const building = new Set(snapshot.lines.filter((line) => line.state === 'building').map((line) => line.category));

  for (const category of new Set(snapshot.lines.filter((line) => line.state !== 'sold' && !building.has(line.category)).map((line) => line.category))) {
    const products = snapshot.products.filter((product) => product.category === category && product.phase !== 'clearance');
    const categoryPoints = snapshot.lines.filter((line) => line.category === category && line.state !== 'sold')
      .reduce((sum, line) => sum + Number(line.capacityPoints), 0);
    const found = resolveBottleneck(snapshot, category, products, categoryPoints, params);
    if (!found || growthRoom <= 0) continue;
    const bottleneck = found.product;
    const addPoints = Math.min(growthRoom, categoryPoints * 0.25);
    const addUnits = Math.max(1, Math.floor(addPoints / bottleneck.workPoints));
    const option = buildExpansionOption({
      category, addUnitsPerTurn: addUnits, product: bottleneck, unitMargin: bottleneck.price - bottleneck.unitCost,
      optimism: params.optimismCorrection, growthRoom, workPoints: bottleneck.workPoints
    });
    const budget = snapshot.finance.freeCash * params.investmentShare;
    const payback = option.conservativePaybackTurns ?? 99;
    options.push({
      optionId: `invest:${category}`, type: 'START_LINE_INVESTMENT', ...option,
      readyTurn: snapshot.turn + CAPACITY_RULES.preparationTurns + 1,
      affordable: option.investment <= budget,
      recommended: option.fitsGrowthLimit && option.investment <= budget && payback <= params.paybackTarget,
      utility: resolveOptionUtility({ benefits: { growth: 0.4, profit: payback <= params.paybackTarget ? 0.3 : -0.1 }, weights, risk: 0.1 * payback / params.paybackTarget, riskAversion: params.riskAversion }),
      reason: `${found.reason}; povrat ${payback === 99 ? 'nije izvjestan' : `${payback} poteza`}`
    });
  }

  return options;
}

// Nadogradnja i nova porodica zamenjuju prethodnika; ekonomicna i specijalizovana varijanta sire portfolio.
function widensPortfolio(type) {
  return type === 'economy' || type === 'specialized';
}

function developmentOptions(snapshot, params, weights) {
  const activeProjects = snapshot.projects.filter((project) => project.status === 'active').length;
  if (activeProjects >= MAX_PARALLEL_PROJECTS) return [];
  const options = [];
  const portfolio = countProductionPortfolio(snapshot);

  const cash = Math.max(1, Number(snapshot.company.cash || 0));
  const busy = new Set(snapshot.projects.filter((project) => project.status === 'active').map((project) => project.baseProductId));

  // Jedan projekat po proizvodu; zivi naslednik (proba ili prodaja) iskljucuje novu verziju i porodicu (REQ-SW-201).
  for (const product of snapshot.products.filter((entry) => ['growth', 'maturity', 'decline'].includes(entry.phase) && !busy.has(entry.id))) {
    if (Number(product.sni) < params.successorThreshold - 0.15) continue;
    const competency = snapshot.competencies.find((entry) => entry.category === product.category);
    const preferred = chooseSuccessorType({ ...product, techGap: product.sniParts?.techGap, buyersPreferPrice: snapshot.market.buyersPreferPrice?.[product.category] });
    const types = [...new Set([preferred, 'upgrade', 'family'])].filter((type) => widensPortfolio(type) || !product.liveSuccessor);
    for (const type of types) {
      const cost = resolveProjectCost(type, product.category);
      const turns = resolveProjectTurns(type);
      options.push({
        optionId: `dev:${product.id}:${type}`, type: 'START_PRODUCT_DEVELOPMENT', projectType: type, baseProductId: product.id,
        baseProductName: product.name, category: product.category, cost, turns, readyTurn: snapshot.turn + turns,
        expectedTech: Number(resolveProjectedTech(type, competency?.techLevel ?? product.level).toFixed(4)),
        sni: product.sni, preferredType: preferred,
        recommended: type === preferred && product.sni >= params.successorThreshold && cost <= snapshot.finance.developmentFund
          && !(widensPortfolio(type) && portfolio >= params.portfolioWidth),
        utility: resolveOptionUtility({ benefits: { innovation: 0.5 * product.sni, growth: 0.3 * product.sni, profit: 0.1 }, weights, risk: cost / cash * 0.2, riskAversion: params.riskAversion }),
        reason: `SNI ${product.sni.toFixed(2)} (prag ${params.successorThreshold.toFixed(2)})${widensPortfolio(type) && portfolio >= params.portfolioWidth ? `; portfolio pun (${portfolio}/${params.portfolioWidth})` : ''}`
      });
    }
  }

  return options;
}

function categoryEntryOptions(snapshot, params, weights) {
  const harvested = new Set(snapshot.harvestedCategories ?? []);
  const owned = new Set(snapshot.competencies.filter((entry) => Number(entry.techLevel) > 0 && entry.hasLines).map((entry) => entry.category));
  const held = new Set([...owned].filter((category) => !harvested.has(category)));
  if (held.size >= params.maxCategories) return [];
  if (Number(snapshot.lastCategoryEntryTurn ?? -99) > snapshot.turn - CATEGORY_ENTRY_COOLDOWN_TURNS) return [];
  if (snapshot.projects.some((project) => project.status === 'active' && project.projectType === 'category')) return [];
  const fund = Math.max(0, Number(snapshot.finance.developmentFund || 0));
  const salvageAvailable = resolvePivotSalvage(snapshot, Infinity).available;

  return COMPANY_CATEGORIES.filter((category) => !owned.has(category)).map((category) => {
    const entry = resolveCategoryEntry(snapshot.competencies, category);
    const stats = snapshot.market.categories[category] ?? {};
    const reference = resolveReferenceProduct(category);
    const cost = resolveProjectCost('category', category, entry.costMultiplier) + reference.moduleInvestment * CAPACITY_RULES.entryModuleShare;
    const attractiveness = resolveCategoryAttractiveness(stats);
    const capability = resolveCategoryCapability({ entryLevel: entry.level, freeCash: fund + salvageAvailable, entryCost: cost });
    const score = Number((attractiveness * capability).toFixed(4));
    const pivot = resolvePivotSalvage(snapshot, Math.max(0, cost - fund));
    const fundable = cost <= fund + pivot.covered + 1e-6;
    const cashCost = Math.max(0, cost - pivot.covered);
    // Rizik raste sa udelom troska u novcu firme, uz osnovnu neizvesnost novog trzista (REQ-SW-200).
    const risk = CATEGORY_ENTRY_RISK.base + CATEGORY_ENTRY_RISK.costWeight * Math.min(1, cashCost / Math.max(1, Number(snapshot.company.cash || 0)));
    return {
      optionId: `enter:${category}`, type: 'ENTER_CATEGORY', category, cost, turns: resolveProjectTurns('category', entry.costMultiplier),
      entryLevel: entry.level, sourceCategory: entry.sourceCategory, attractiveness, capability, score,
      salvageLines: pivot.lines, cashCost,
      recommended: score >= params.categoryEntryThreshold && fundable && countProductionPortfolio(snapshot) < params.portfolioWidth,
      utility: resolveOptionUtility({ benefits: { growth: score, innovation: 0.3, profit: 0.2 * attractiveness }, weights, risk, riskAversion: params.riskAversion }),
      reason: `privlacnost ${attractiveness.toFixed(2)} x sposobnost ${capability.toFixed(2)}${pivot.lines.length > 0 ? `; prodaja ${pivot.lines.length} linije iz kategorija u zetvi` : ''}`
    };
  }).filter((option) => option.score >= params.categoryEntryThreshold * 0.8);
}

// Istrazivanje ide u kategorije sa prodajom ili privlacnim trzistem, nikad u zetvu (REQ-SW-188).
function researchOptions(snapshot, params, weights) {
  const budget = snapshot.finance.developmentFund * params.researchShare;
  if (budget <= 0) return [];
  const harvested = new Set(snapshot.harvestedCategories ?? []);

  return snapshot.competencies.filter((entry) => entry.hasLines && Number(entry.techLevel) > 0 && !harvested.has(entry.category)).flatMap((competency) => {
    const quarter = resolveReferenceProduct(competency.category).quarterCost;
    const stats = snapshot.market.categories[competency.category] ?? {};
    const attractiveness = resolveCategoryAttractiveness(stats);
    const hasSales = Number(stats.shares?.[snapshot.company.id] ?? 0) > 0;
    const marketCase = hasSales || attractiveness >= 0.2;
    const ownLevels = snapshot.products.filter((product) => product.category === competency.category && product.phase !== 'clearance').map((product) => Number(product.level));
    const techLead = Number(competency.techLevel) - (ownLevels.length > 0 ? Math.max(...ownLevels) : Number(competency.techLevel));
    if (techLead >= RESEARCH_MAX_TECH_LEAD) return [];
    return [0.1, 0.25].map((share) => Math.min(budget, share * quarter)).filter((amount) => amount > 0).map((amount) => ({
      optionId: `research:${competency.category}:${Math.round(amount)}`, type: 'ALLOCATE_RESEARCH', category: competency.category,
      amount, expectedGain: Number(resolveResearchGain(competency.techLevel, amount, quarter).toFixed(4)),
      recommended: marketCase && snapshot.finance.developmentFund >= 2 * amount && (snapshot.finance.operatingProfit4 > 0 || snapshot.finance.developmentFund > quarter),
      utility: resolveOptionUtility({ benefits: { innovation: 0.4 * amount / quarter / 0.25 * (0.5 + attractiveness) }, weights, risk: 0.05, riskAversion: params.riskAversion }),
      reason: `T ${Number(competency.techLevel).toFixed(2)} u kategoriji, privlacnost ${attractiveness.toFixed(2)}${hasSales ? ', firma prodaje' : ''}`
    }));
  });
}

function buildStrategicOptions(snapshot, params, weights) {
  return [
    ...investmentOptions(snapshot, params, weights),
    ...developmentOptions(snapshot, params, weights),
    ...categoryEntryOptions(snapshot, params, weights),
    ...researchOptions(snapshot, params, weights),
    ...lineOptions(snapshot)
  ];
}

export { buildStrategicOptions };
