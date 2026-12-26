import assert from 'node:assert/strict';
import test from 'node:test';
import { premiumOptions, processOptions, resolveMissionProject } from '../../src/companies/agent/missionOptions.js';
import { CLEARANCE_RULES, isClearanceOver, resolveClearanceDiscount, resolveOfferUnitCost, resolveProductLimits } from '../../src/companies/clearancePolicy.js';
import { markLastModels, resolveExportIncome, resolveKeptCategories, resolveKnowledgeFloor } from '../../src/companies/coreCategoryPolicy.js';
import { resolveLifecyclePhase } from '../../src/companies/lifecyclePolicy.js';
import { resolveLineMaintenance, resolveSupportCost, resolveUnitCost } from '../../src/companies/productCostPolicy.js';
import { resolveBaselineDemand } from '../../src/companies/productionPlanPolicy.js';
import { resolveProjectCost } from '../../src/companies/successorPolicy.js';
import { resolveDecayedLevel, resolveProductionGain } from '../../src/companies/technologyPolicy.js';
import { resolveOverLimitShare } from '../../../shared/weapons/weaponLimits.js';
import { designPremiumModel } from '../../src/companies/specialModelPolicy.js';

const atlas = { id: 1, code: 'C01' };
const vektor = { id: 2, code: 'C02' };
const line = (id, companyId, category, state = 'idle', extra = {}) => ({ id, companyId, category, state, idleTurns: 9, capacityPoints: 1000, investmentValue: 100000, ...extra });

test('firma ne napušta glavnu kategoriju ni kategoriju u kojoj je posljednji proizvođač', () => {
  const lines = [line(1, 1, 'tanks'), line(2, 1, 'armored_vehicles'), line(3, 2, 'armored_vehicles'), line(4, 2, 'small_arms')];
  assert.deepEqual([...resolveKeptCategories(atlas, lines)], ['tanks']);
  assert.deepEqual([...resolveKeptCategories(vektor, lines)].sort(), ['armored_vehicles', 'small_arms']);
  lines[2].state = 'sold';
  assert.ok(resolveKeptCategories(atlas, lines).has('armored_vehicles'), 'druga firma je upravo prodala liniju');
});

test('izvoz i remont pokrivaju tačno održavanje linije bez posla i prestaju čim ima posla', () => {
  const idle = line(1, 1, 'tanks');
  const upkeep = resolveLineMaintenance(idle) + resolveSupportCost('tanks', 'stock', idle.investmentValue);
  const rivals = [line(9, 2, 'armored_vehicles')];
  assert.equal(resolveExportIncome(atlas, [idle, line(2, 1, 'tanks', 'idle', { capacityPoints: 500 }), line(3, 1, 'armored_vehicles'), ...rivals]), upkeep);
  assert.equal(resolveExportIncome(atlas, [{ ...idle, state: 'active', idleTurns: 0 }, ...rivals]), 0);
  assert.equal(resolveExportIncome(atlas, [{ ...idle, state: 'sold' }, ...rivals]), 0);
});

test('znanje glavne kategorije sa linijom ne pada ispod početnog nivoa', () => {
  const lines = [line(1, 1, 'tanks'), line(2, 1, 'armored_vehicles')];
  const decay = (category, techLevel) => resolveDecayedLevel({ techLevel, lastActiveTurn: 0 }, 20, resolveKnowledgeFloor(atlas, lines, category));
  assert.equal(decay('tanks', 0.45), 0.45);
  assert.equal(decay('tanks', 0.6), 0.59);
  assert.equal(decay('armored_vehicles', 0.35), 0.34);
  assert.equal(resolveKnowledgeFloor(atlas, [], 'tanks'), 0.25);
});

test('posljednji model kategorije ostaje u ponudi dok ne dobije nasljednika', () => {
  const lines = [line(1, 1, 'tanks')];
  const model = (id, launchedTurn, phase = 'decline') => ({ id, companyId: 1, category: 'tanks', phase, productionStatus: 'on_order', launchedTurn, level: 0.4 });
  const marked = markLastModels([model(1, -8), model(2, 5)], [atlas], lines);
  assert.deepEqual(marked.map((product) => product.isLastModel), [false, true]);
  const phase = (isLastModel) => resolveLifecyclePhase({ phase: 'decline', dormant: true, turnsWithoutOrders: 40, dormantTurns: 8, hasLines: true, freeStock: 3, isLastModel, currentTurn: 50, launchedTurn: 5 });
  assert.equal(phase(true), 'decline');
  assert.equal(phase(false), 'clearance');
});

test('kategorija bez kupaca drži četvrtinu osnovne zalihe', () => {
  const input = { phase: 'maturity', canProduce: true, unitsPerTurn: 20, siblingCount: 1 };
  assert.equal(resolveBaselineDemand(input), 20);
  assert.equal(resolveBaselineDemand({ ...input, hasBuyers: false }), 5);
});

test('iskustvo iz izrade raste sa udjelom posla i opada sa znanjem', () => {
  assert.ok(Math.abs(resolveProductionGain(0.5, 0.25) - 0.01) < 1e-9);
  assert.ok(Math.abs(resolveProductionGain(0.5, 1) - 0.01) < 1e-9);
  assert.ok(Math.abs(resolveProductionGain(0.5, 0.125) - 0.005) < 1e-9);
  assert.equal(resolveProductionGain(0.5, 0), 0);
});

function snapshot({ mission = 'tank_leader', category = 'tanks', product = {}, fund = 500000, profit = 1, tech = 0.5 } = {}) {
  return {
    turn: 20, mission: { code: mission, primaryCategory: category, productMix: 'balanced' }, projects: [],
    finance: { developmentFund: fund, operatingProfit4: profit },
    competencies: [{ category, techLevel: tech, hasLines: true }],
    products: [{ id: 5, name: 'T-54', category, phase: 'maturity', isLastModel: true, ageTurns: 9, newerFamily: 'T-62', processLevel: 0, attack: 60, defense: 60, health: 90, ...product }]
  };
}
const weights = { profit: 0.2, growth: 0.2, safety: 0.2, reliability: 0.2, innovation: 0.2 };

test('misija obnavlja glavni model i bez narudžbi, ali samo kad je vrijeme i kad ima novca', () => {
  const project = (options) => { const data = snapshot(options); return resolveMissionProject(data, data.products[0]); };
  assert.equal(project(), 'family');
  assert.equal(project({ product: { newerFamily: null } }), 'upgrade', 'nova porodica još nije stigla');
  assert.equal(project({ product: { ageTurns: 5 } }), null);
  assert.equal(project({ mission: 'value_leader', category: 'armored_vehicles' }), null, 'proizvođač povoljnog naoružanja rjeđe mijenja model');
  const upgrade = resolveProjectCost('upgrade', 'tanks');
  assert.equal(project({ fund: upgrade + 1 }), 'upgrade');
  assert.equal(project({ fund: upgrade + 1, profit: 0 }), null, 'bez zarade ide najviše pola fonda');
  assert.equal(project({ fund: upgrade + 1, profit: 0, product: { ageTurns: 16 } }), 'upgrade', 'dvostruko stariji model više ne čeka zaradu');
});

test('proizvođač povoljnog naoružanja ulaže u jeftiniju izradu do trećeg nivoa', () => {
  const options = (data) => processOptions(data, { riskAversion: 0.5 }, weights);
  assert.equal(options(snapshot()).length, 0);
  const [option] = options(snapshot({ mission: 'value_leader', category: 'armored_vehicles' }));
  assert.deepEqual([option.projectType, option.recommended], ['process', true]);
  assert.equal(options(snapshot({ mission: 'value_leader', category: 'armored_vehicles', product: { processLevel: 3 } })).length, 0);
  const weapon = { category: 'tanks', attack: 60, defense: 70, health: 100 };
  assert.ok(Math.abs(resolveUnitCost({ ...weapon, processLevel: 3 }) / resolveUnitCost(weapon) - 0.91) < 1e-6);
});

test('premijum model preko granice nudi samo firma sa znanjem od 0,8 i samo jedan', () => {
  const options = (data) => premiumOptions(data, { riskAversion: 0.5 }, weights);
  assert.equal(options(snapshot({ tech: 0.79 })).length, 0);
  const [option] = options(snapshot({ tech: 0.85 }));
  assert.equal(option.projectType, 'special');
  const { stats, costMultiplier } = designPremiumModel('tanks', 0.85);
  assert.ok(resolveOverLimitShare('tanks', stats) > 0 && resolveOverLimitShare('tanks', stats) <= 0.2);
  assert.ok(costMultiplier > 1);
  assert.equal(options(snapshot({ tech: 0.85, product: stats })).length, 0, 'premijum model već postoji');
});

test('popust rasprodaje raste do 40 %, a poslije osam poteza ostatak odlazi', () => {
  assert.deepEqual([0, 1, 4, 20].map(resolveClearanceDiscount), [0.1, 0.14, 0.26, 0.4]);
  const product = { phase: 'clearance', clearanceTurn: 10, unitCost: 1000 };
  assert.equal(isClearanceOver(product, 10 + CLEARANCE_RULES.turns - 1), false);
  assert.equal(isClearanceOver(product, 10 + CLEARANCE_RULES.turns), true);
  const limits = { floor: -0.15, ceiling: 0.25, marketLimit: 0.2 };
  assert.equal(resolveProductLimits(product, limits, 15).floor, -0.3);
  assert.equal(resolveProductLimits({ ...product, phase: 'maturity' }, limits, 15), limits);
  assert.equal(resolveOfferUnitCost(product), 250);
});
