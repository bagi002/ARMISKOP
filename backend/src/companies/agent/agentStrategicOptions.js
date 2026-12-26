import { CAPACITY_RULES, CATEGORY_ENTRY_COOLDOWN_TURNS, COMPANY_CATEGORIES, MAX_PARALLEL_PROJECTS } from '../companyConstants.js';
import { buildExpansionOption, resolveGrowthRoom } from '../capacityPolicy.js';
import { resolveReferenceProduct } from '../productCostPolicy.js';
import { isUnderservedCategory, isVacantCategory, resolveCategoryAttractiveness, resolveCategoryCapability } from '../portfolioPolicy.js';
import { chooseSuccessorType, resolveProjectCost, resolveProjectTurns, resolveProjectedTech } from '../successorPolicy.js';
import { resolveCategoryEntry, resolveResearchGain } from '../technologyPolicy.js';
import { countProductionPortfolio, lineOptions, resolvePivotSalvage } from './agentAssetOptions.js';
import { resolveOptionUtility } from './agentGoals.js';
import { resolveBottleneck, resolveContractCoverage, resolveExpansionScale, summarizeCategoryLoad } from './capacityBottleneck.js';
import { MISSION_UTILITY, isMissionResearch, isPrimary, premiumOptions, processOptions, resolveMissionProject } from './missionOptions.js';

const CATEGORY_ENTRY_RISK = Object.freeze({ base: 0.1, costWeight: 0.2 });
// Blag dodatak koristi rasta i profita za ulazak u ispraznjenu kategoriju (REQ-SW-237); prag, finansiranje i rizik ostaju.
const VACANT_CATEGORY_BONUS = Object.freeze({ growth: 0.1, profit: 0.1 });
// Ozbiljna nestasica uz premalo proizvodjaca garantuje prodaju, pa je ulazak manji rizik (REQ-SW-774).
const SHORTAGE_ENTRY_RISK_SHARE = 0.5;
// Istrazivanje ima smisla dok T nije daleko ispred proizvoda; dalje prednost ima razvoj (REQ-SW-199).
const RESEARCH_MAX_TECH_LEAD = 0.15;

// Strateske opcije sjednice uprave (plan 6.4, 6.6, 6.8, 5.4): pravila racunaju brojke i korisnost, agent bira po parametrima firme.
function investmentOptions(snapshot, params, weights) {
  const options = [];
  const baseRoom = resolveGrowthRoom(snapshot.lines, snapshot.turn);

  for (const category of new Set(snapshot.lines.filter((line) => line.state !== 'sold').map((line) => line.category))) {
    const load = summarizeCategoryLoad(snapshot, category);
    // Usko grlo traje dok nova linija ne proradi; paralelna gradnja samo uz veliki nepokriven zaostatak (REQ-SW-202, REQ-SW-225).
    const scale = resolveExpansionScale(load);
    if (!scale.allowed) continue;
    const products = snapshot.products.filter((product) => product.category === category && product.phase !== 'clearance');
    const found = resolveBottleneck(snapshot, category, products, load, params);
    if (!found) continue;
    const bottleneck = found.product;
    const wanted = load.categoryPoints * scale.addShare;
    // Ugovorima pokriveno prosirenje koristi veci limit rasta firme.
    const coveredRoom = resolveGrowthRoom(snapshot.lines, snapshot.turn, CAPACITY_RULES.coveredGrowthCapPerFourTurns);
    const growthRoom = resolveContractCoverage(load, Math.min(coveredRoom, wanted)) >= 0.5 ? coveredRoom : baseRoom;
    if (growthRoom <= 0) continue;
    const addPoints = Math.min(growthRoom, wanted);
    const coverage = resolveContractCoverage(load, addPoints);
    // Najblizi ceo komad u granici rasta, da mala linija skupog modela ne padne na jedan komad (REQ-SW-226).
    const addUnits = Math.max(1, Math.min(Math.round(addPoints / bottleneck.workPoints), Math.floor(growthRoom / bottleneck.workPoints)));
    const option = buildExpansionOption({
      category, addUnitsPerTurn: addUnits, product: bottleneck, unitMargin: bottleneck.price - bottleneck.unitCost,
      optimism: params.optimismCorrection, growthRoom, workPoints: bottleneck.workPoints
    });
    const budget = snapshot.finance.freeCash * params.investmentShare;
    const payback = option.conservativePaybackTurns ?? 99;
    // Kapacitet za vec potpisan posao nosi manji rizik od spekulativnog (REQ-SW-225).
    const risk = 0.1 * payback / params.paybackTarget * (1 - 0.75 * coverage);
    options.push({
      optionId: `invest:${category}`, type: 'START_LINE_INVESTMENT', ...option, contractCoverage: Number(coverage.toFixed(2)),
      readyTurn: snapshot.turn + CAPACITY_RULES.preparationTurns + 1,
      affordable: option.investment <= budget,
      recommended: option.fitsGrowthLimit && option.investment <= budget && payback <= params.paybackTarget,
      utility: resolveOptionUtility({ benefits: { growth: 0.4, profit: payback <= params.paybackTarget ? 0.3 : -0.1 }, weights, risk, riskAversion: params.riskAversion }),
      reason: `${found.reason}; povrat ${payback === 99 ? 'nije izvjestan' : `${payback} poteza`}${coverage > 0 ? `; ugovorima pokriveno ${Math.round(coverage * 100)}%` : ''}`
    });
  }

  return options;
}

// Nadogradnja i nova porodica zamenjuju prethodnika; ekonomicna i specijalizovana varijanta sire portfolio.
function widensPortfolio(type) {
  return type === 'economy' || type === 'specialized';
}

function describeDevelopment(product, type, { mission, params, portfolio }) {
  if (type === mission) return `misija: novi model glavne kategorije poslije ${product.ageTurns} poteza`;
  const full = widensPortfolio(type) && portfolio >= params.portfolioWidth ? `; portfolio pun (${portfolio}/${params.portfolioWidth})` : '';
  return `SNI ${product.sni.toFixed(2)} (prag ${params.successorThreshold.toFixed(2)})${full}`;
}

function developmentOptions(snapshot, params, weights) {
  const activeProjects = snapshot.projects.filter((project) => project.status === 'active').length;
  if (activeProjects >= MAX_PARALLEL_PROJECTS) return [];
  const options = [...processOptions(snapshot, params, weights), ...premiumOptions(snapshot, params, weights)];
  const portfolio = countProductionPortfolio(snapshot);

  const cash = Math.max(1, Number(snapshot.company.cash || 0));
  const busy = new Set(snapshot.projects.filter((project) => project.status === 'active').map((project) => project.baseProductId));

  // Jedan projekat po proizvodu; zivi naslednik (proba ili prodaja) iskljucuje novu verziju i porodicu (REQ-SW-201).
  for (const product of snapshot.products.filter((entry) => ['growth', 'maturity', 'decline'].includes(entry.phase) && !busy.has(entry.id))) {
    const mission = resolveMissionProject(snapshot, product);
    if (!mission && Number(product.sni) < params.successorThreshold - 0.15) continue;
    const competency = snapshot.competencies.find((entry) => entry.category === product.category);
    const chosen = chooseSuccessorType({ ...product, techGap: product.sniParts?.techGap, buyersPreferPrice: snapshot.market.buyersPreferPrice?.[product.category] });
    // Porodica novija od postojece postoji tek kad joj dodje godina (REQ-SW-1488); do tada firma radi novu verziju.
    const hasFamily = product.newerFamily !== null;
    const preferred = chosen === 'family' && !hasFamily ? 'upgrade' : chosen;
    const types = [...new Set([preferred, 'upgrade', ...(hasFamily ? ['family'] : [])])].filter((type) => widensPortfolio(type) || !product.liveSuccessor);
    for (const type of types) {
      const cost = resolveProjectCost(type, product.category);
      const turns = resolveProjectTurns(type);
      options.push({
        optionId: `dev:${product.id}:${type}`, type: 'START_PRODUCT_DEVELOPMENT', projectType: type, baseProductId: product.id,
        baseProductName: product.name, category: product.category, cost, turns, readyTurn: snapshot.turn + turns,
        expectedTech: Number(resolveProjectedTech(type, competency?.techLevel ?? product.level).toFixed(4)),
        sni: product.sni, preferredType: preferred,
        recommended: type === mission || (type === preferred && product.sni >= params.successorThreshold && cost <= snapshot.finance.developmentFund
          && !(widensPortfolio(type) && portfolio >= params.portfolioWidth)),
        utility: Number((resolveOptionUtility({ benefits: { innovation: 0.5 * product.sni, growth: 0.3 * product.sni, profit: 0.1 }, weights, risk: cost / cash * 0.2, riskAversion: params.riskAversion }) + (type === mission ? MISSION_UTILITY : 0)).toFixed(4)),
        reason: describeDevelopment(product, type, { mission, params, portfolio })
      });
    }
  }

  return options;
}

function categoryEntryOptions(snapshot, params, weights) {
  const harvested = new Set(snapshot.harvestedCategories ?? []);
  const owned = new Set(snapshot.competencies.filter((entry) => Number(entry.techLevel) > 0 && entry.hasLines).map((entry) => entry.category));
  const held = new Set([...owned].filter((category) => !harvested.has(category)));
  // Firma koja je izgubila glavnu kategoriju vraca se u nju prije svega ostalog (REQ-SW-1491).
  const returning = COMPANY_CATEGORIES.find((category) => isPrimary(snapshot, category) && !owned.has(category));
  if (!returning && held.size >= params.maxCategories) return [];
  if (!returning && Number(snapshot.lastCategoryEntryTurn ?? -99) > snapshot.turn - CATEGORY_ENTRY_COOLDOWN_TURNS) return [];
  if (snapshot.projects.some((project) => project.status === 'active' && project.projectType === 'category')) return [];
  const fund = Math.max(0, Number(snapshot.finance.developmentFund || 0));
  const salvageAvailable = resolvePivotSalvage(snapshot, Infinity).available;

  return COMPANY_CATEGORIES.filter((category) => (returning ? category === returning : !owned.has(category))).map((category) => {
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
    const vacant = isVacantCategory(stats);
    const underserved = isUnderservedCategory(stats);
    const baseRisk = CATEGORY_ENTRY_RISK.base + CATEGORY_ENTRY_RISK.costWeight * Math.min(1, cashCost / Math.max(1, Number(snapshot.company.cash || 0)));
    const risk = baseRisk * (vacant || underserved ? SHORTAGE_ENTRY_RISK_SHARE : 1);
    const bonus = vacant || underserved ? VACANT_CATEGORY_BONUS : { growth: 0, profit: 0 };
    return {
      optionId: `enter:${category}`, type: 'ENTER_CATEGORY', category, cost, turns: resolveProjectTurns('category', entry.costMultiplier),
      entryLevel: entry.level, sourceCategory: entry.sourceCategory, attractiveness, capability, score,
      salvageLines: pivot.lines, cashCost, vacant, underserved,
      recommended: fundable && (Boolean(returning) || (score >= params.categoryEntryThreshold && countProductionPortfolio(snapshot) < params.portfolioWidth)),
      utility: resolveOptionUtility({ benefits: { growth: score + bonus.growth, innovation: 0.3, profit: 0.2 * attractiveness + bonus.profit }, weights, risk, riskAversion: params.riskAversion }) + (returning ? MISSION_UTILITY : 0),
      reason: `privlačnost ${attractiveness.toFixed(2)} x sposobnost ${capability.toFixed(2)}${vacant ? '; tržište bez proizvođača uz ozbiljnu nestašicu' : underserved ? '; premalo proizvođača uz ozbiljnu nestašicu' : ''}${pivot.lines.length > 0 ? `; prodaja ${pivot.lines.length} linije iz kategorija u žetvi` : ''}`
    };
  }).filter((option) => returning || option.score >= params.categoryEntryThreshold * 0.8);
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
      recommended: isMissionResearch(snapshot, competency.category, amount)
        || (marketCase && snapshot.finance.developmentFund >= 2 * amount && (snapshot.finance.operatingProfit4 > 0 || snapshot.finance.developmentFund > quarter)),
      utility: resolveOptionUtility({ benefits: { innovation: 0.4 * amount / quarter / 0.25 * (0.5 + attractiveness) }, weights, risk: 0.05, riskAversion: params.riskAversion }),
      reason: `T ${Number(competency.techLevel).toFixed(2)} u kategoriji, privlačnost ${attractiveness.toFixed(2)}${hasSales ? ', firma prodaje' : ''}`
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
