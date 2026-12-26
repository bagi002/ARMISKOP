import { resolveOverLimitShare } from '../../../../shared/weapons/weaponLimits.js';
import { MAX_PROCESS_LEVEL, PROCESS_COST_STEP } from '../processPolicy.js';
import { designPremiumModel } from '../specialModelPolicy.js';
import { resolveProjectCost, resolveProjectTurns } from '../successorPolicy.js';
import { resolveOptionUtility } from './agentGoals.js';

// Ulaganje prema misiji (REQ-SW-1491): novac iznad rezerve ide u glavnu kategoriju i bez narudzbi. Lideri kvaliteta
// cesce obnavljaju model, a proizvodjaci povoljnog naoruzanja snizavaju trosak izrade.
const MISSION_STYLES = Object.freeze({
  tank_leader: 'quality', aircraft_leader: 'quality', air_defense_leader: 'quality', value_leader: 'value', air_value: 'value'
});
const REFRESH_TURNS = Object.freeze({ quality: 8, value: 12, regular: 12 });
const MISSION_UTILITY = 0.15;
// Premijum model preko granice kategorije nudi samo firma sa vrhunskim znanjem (REQ-SW-1492).
const PREMIUM_MIN_TECH = 0.8;

function resolveMissionStyle(snapshot) {
  return MISSION_STYLES[snapshot.mission?.code] ?? 'regular';
}

function isPrimary(snapshot, category) {
  return Boolean(category) && snapshot.mission?.primaryCategory === category;
}

// Bez zarade misija trosi najvise pola razvojnog fonda, da firmi ostane za odrzavanje i za prvi sljedeci posao.
// Kad je model dvostruko stariji od roka obnove, zamjena vise ne ceka zaradu.
function resolveMissionBudget(snapshot, isOverdue = false) {
  return snapshot.finance.developmentFund * (snapshot.finance.operatingProfit4 > 0 || isOverdue ? 1 : 0.5);
}

// Nova porodica kad joj je vrijeme doslo i kad je firma moze platiti, inace nova verzija; null kad model nije za zamjenu.
function resolveMissionProject(snapshot, product) {
  if (!isPrimary(snapshot, product.category) || !product.isLastModel || product.phase === 'trial') return null;
  const refreshTurns = REFRESH_TURNS[resolveMissionStyle(snapshot)];
  if (Number(product.ageTurns) < refreshTurns) return null;
  if (snapshot.projects.some((project) => project.status === 'active' && project.category === product.category && project.projectType !== 'process')) return null;
  const types = product.newerFamily === null ? ['upgrade'] : ['family', 'upgrade'];
  const budget = resolveMissionBudget(snapshot, Number(product.ageTurns) >= 2 * refreshTurns);
  return types.find((type) => resolveProjectCost(type, product.category) <= budget) ?? null;
}

function processOptions(snapshot, params, weights) {
  if (resolveMissionStyle(snapshot) !== 'value') return [];
  return snapshot.products.filter((product) => isPrimary(snapshot, product.category) && product.isLastModel && product.phase !== 'trial'
    && Number(product.processLevel ?? 0) < MAX_PROCESS_LEVEL).map((product) => {
    const cost = resolveProjectCost('process', product.category);
    const turns = resolveProjectTurns('process');
    return {
      optionId: `dev:${product.id}:process`, type: 'START_PRODUCT_DEVELOPMENT', projectType: 'process', baseProductId: product.id, baseProductName: product.name,
      category: product.category, cost, turns, readyTurn: snapshot.turn + turns, recommended: cost <= resolveMissionBudget(snapshot),
      utility: resolveOptionUtility({ benefits: { profit: 0.3, growth: 0.1 }, weights, risk: 0.02, riskAversion: params.riskAversion }),
      reason: `misija: izrada ${product.name} jeftinija za ${Math.round(PROCESS_COST_STEP * 100)}%`
    };
  });
}

function premiumOptions(snapshot, params, weights) {
  const category = snapshot.mission?.primaryCategory;
  const competency = snapshot.competencies.find((entry) => entry.category === category && entry.hasLines);
  if (!competency || Number(competency.techLevel) < PREMIUM_MIN_TECH) return [];
  const hasPremium = snapshot.products.some((product) => product.phase !== 'clearance' && resolveOverLimitShare(product.category, product) > 0);
  if (hasPremium || snapshot.projects.some((project) => project.status === 'active' && project.projectType === 'special')) return [];
  const design = designPremiumModel(category, competency.techLevel, snapshot.mission.productMix);
  const cost = resolveProjectCost('special', category, design.costMultiplier);
  const turns = resolveProjectTurns('special') + design.extraTurns;
  return [{
    optionId: `dev:premium:${category}`, type: 'START_PRODUCT_DEVELOPMENT', projectType: 'special', baseProductId: null, baseProductName: 'premijum model',
    category, cost, turns, readyTurn: snapshot.turn + turns, design: { level: design.level, mix: design.mix, position: 'premium' },
    recommended: cost <= resolveMissionBudget(snapshot),
    utility: resolveOptionUtility({ benefits: { innovation: 0.6, growth: 0.2, profit: 0.1 }, weights, risk: 0.05, riskAversion: params.riskAversion }),
    reason: `misija: premijum model preko granice kategorije (znanje ${Number(competency.techLevel).toFixed(2)})`
  }];
}

// Istrazivanje glavne kategorije trosi samo novac preko cijene sljedece verzije modela.
function isMissionResearch(snapshot, category, amount) {
  return isPrimary(snapshot, category) && resolveMissionBudget(snapshot) - amount >= resolveProjectCost('upgrade', category);
}

export { MISSION_UTILITY, PREMIUM_MIN_TECH, isMissionResearch, isPrimary, premiumOptions, processOptions, resolveMissionProject };
