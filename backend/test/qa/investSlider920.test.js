import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1453 (Issue #920): jedan klizač ulaganja sa cijenom i učinkom.
const { MAX_TICKS, buildLevelMarks, resolveAffordablePoints } = await import('../../../frontend/src/utils/investSliderUi.js');
const { resolveFactoryInvestEffect } = await import('../../../frontend/src/utils/factoryInvestUi.js');
const { resolveSpendFund } = await import('../../../frontend/src/utils/stateBudgetSpendUi.js');
const { resolveCityIncome, resolveFactoryPlannedProfit, resolveInfrastructureInvestmentCost } = await import('../../../shared/economy/index.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/components/${path}`, import.meta.url))).default;
const FactoryInvestSlider = load('invest/FactoryInvestSlider.jsx');
const UniversityInvestSlider = load('invest/UniversityInvestSlider.jsx');
const CityInfrastructurePanel = load('CityInfrastructurePanel.jsx');

const factory = (over = {}) => ({ id: 1, name: 'Fabrika', level: 4, xp: 900, xpDecay: 13.5, xpToNextLevel: 100, profit: resolveFactoryPlannedProfit(4), governmentXpCostFactor: 1, engineerEffects: {}, ...over });
const city = (over = {}) => ({ population: 16000, isOccupied: false, factories: [factory()], ...over });
const fund = (amount) => ({ label: 'Budžet: Industrija', amount, href: '/kasa' });
const render = (component, props) => renderInRouter(React.createElement(component, { isBusy: false, onInvest() {}, ...props }));
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('klizač ide do onoga što kasa plaća, a najviše do granice po radnji', () => {
  const linear = (points) => points * 300;
  assert.equal(resolveAffordablePoints({ max: 1000, budget: 30299, costOf: linear }), 100);
  assert.equal(resolveAffordablePoints({ max: 1000, budget: 1e9, costOf: linear }), 1000);
  assert.equal(resolveAffordablePoints({ max: 1000, budget: 299, costOf: linear }), 0);
  assert.equal(resolveAffordablePoints({ max: 1000, budget: -5000, costOf: linear }), 0);
  const rising = (points) => resolveInfrastructureInvestmentCost(36, 16000, points);
  const most = resolveAffordablePoints({ max: 1000, budget: 50000, costOf: rising });
  assert.ok(rising(most) <= 50000 && rising(most + 1) > 50000);
});

test('svaki dostižni nivo ima oznaku, a predugačak niz se prorijedi', () => {
  const marks = buildLevelMarks(900, 4, 1300);
  assert.deepEqual(marks.ticks, [{ level: 5, points: 100 }, { level: 6, points: 600 }, { level: 7, points: 1200 }]);
  assert.deepEqual(marks.jumps, marks.ticks);
  assert.deepEqual(buildLevelMarks(900, 4, 99), { ticks: [], jumps: [] });
  const many = buildLevelMarks(0, 1, 100000);
  assert.ok(many.ticks.length <= MAX_TICKS);
  assert.equal(many.jumps.length, 4);
});

test('procjena dobiti je ista kao obračun grada, i kad fabrike dijele radnike', () => {
  const free = resolveFactoryInvestEffect({ city: city(), factory: factory(), points: 100, cost: 30000 });
  assert.equal(free.level, 5);
  assert.deepEqual(free.jobs, { before: 6000, after: 9000 });
  assert.deepEqual(free.profit, { before: resolveFactoryPlannedProfit(4), after: resolveFactoryPlannedProfit(5) });
  assert.equal(free.payback, Math.ceil(30000 / (resolveFactoryPlannedProfit(5) - resolveFactoryPlannedProfit(4) - 100 * 0.015 * 300)));

  const pair = city({ population: 9000, factories: [factory(), factory({ id: 2 })] });
  const before = resolveCityIncome(9000, pair.factories);
  const first = { ...factory(), profit: before.profitByFactory[0] };
  const shared = resolveFactoryInvestEffect({ city: pair, factory: first, points: 100, cost: 30000 });
  const after = resolveCityIncome(9000, [{ ...first, level: 5 }, pair.factories[1]]);
  assert.equal(shared.profit.after, after.profitByFactory[0]);
  assert.ok(shared.profit.after > shared.profit.before);
  // Svi stanovnici već rade, pa grad dobija samo ono što radnici višeg nivoa donose više (REQ-SW-1512).
  assert.ok(shared.cityGain > 0 && shared.cityGain < shared.profit.after - shared.profit.before);
  assert.equal(shared.payback, Math.ceil(30000 / (shared.cityGain - 100 * 0.015 * 300)));
  assert.ok(shared.payback > free.payback, 'bez slobodnih ljudi povrat je sporiji');
});

test('rok povrata se ne prikazuje kad ga nije moguće pouzdano izračunati', () => {
  const effect = (over, cityOver, points = 100) => resolveFactoryInvestEffect({ city: city(cityOver), factory: factory(), points, cost: points * 300, ...over });
  assert.equal(effect({ isPayerOwner: false }).payback, null);
  assert.equal(effect({}, { isOccupied: true }).payback, null);
  assert.equal(effect({}, {}, 50).payback, null);
  assert.equal(effect({}, {}, 50).level, 4);
  assert.equal(effect({}).keepXp, Math.ceil(1000 / 0.985 - 1000));
});

test('fabrika: cijena sa popustima, upis broja, klizač i učinak na jednom mjestu', () => {
  const discounted = factory({ governmentXpCostFactor: 0.9, engineerEffects: { development: 0.1 } });
  const html = render(FactoryInvestSlider, { city: city({ factories: [discounted] }), factory: discounted, max: 100000, fund: fund(100000), isPayerOwner: true });
  assert.match(html, /type="range"[^>]*min="0"/);
  assert.match(html, /type="number"/);
  assert.match(text(html), /Budžet: Industrija 100\.000 EUR/);
  assert.match(text(html), /24\.300 EUR/);
  assert.match(text(html), /4 → 5/);
  assert.match(text(html), /Radna mjesta/);
  assert.match(text(html), /Osnovna zarada po radniku 1,70 EUR → 1,79 EUR/);
  assert.match(text(html), /Povrat ulaganja/);
  assert.equal((html.match(/type="submit"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /Prenesi novac u kasu/);
});

test('bez novca piše koliko nedostaje i vodi do prenosa u kasu', () => {
  const html = render(FactoryInvestSlider, { city: city(), factory: factory(), max: 100000, fund: fund(3410), isPayerOwner: true });
  assert.match(text(html), /Za nivo 5 treba 30\.000 EUR, a nedostaje 26\.590 EUR/);
  assert.match(html, /href="\/kasa"/);
  assert.match(html, /type="submit"[^>]*disabled|disabled[^>]*type="submit"/);
  const own = resolveSpendFund({ pots: { industry: 5 }, action: 'factory', total: 9, simulationId: 3, payerId: 7 });
  assert.deepEqual([own.amount, own.href], [5, '/simulations/3/states/7?tab=economy&view=budgets&pot=industry']);
  assert.equal(resolveSpendFund({ pots: null, action: 'factory', total: 9, simulationId: 3, payerId: 7 }).href, null);
});

test('isti klizač radi za univerzitet i infrastrukturu', () => {
  const university = { id: 4, name: 'Univerzitet', level: 2, xp: 150, xpToNextLevel: 150, upkeep: 5500 };
  const school = text(render(UniversityInvestSlider, { university, costs: { xpPointCost: 400, maxXpPerAction: 1000 }, fund: fund(1e6) }));
  assert.match(school, /60\.000 EUR/);
  assert.match(school, /5\.500 EUR → 7\.000 EUR/);
  const roads = text(render(CityInfrastructurePanel, {
    city: { infrastructure: 36, population: 16000, infrastructureAttraction: 0.13, governmentCostFactors: { infrastructure: 1 } },
    costs: { maxInfrastructurePointsPerAction: 1000, infrastructurePointCost: 2176 }, fund: fund(20000)
  }));
  assert.match(roads, /36 → 37/);
  assert.match(roads, /\+5/);
  assert.doesNotMatch(roads, /\+10/);
});
