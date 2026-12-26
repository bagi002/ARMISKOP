import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1449 (Issue #914): kasa kroz 12 poteza, procjena iz iste računice i predlozi sa izračunatim iznosom.
const cityActions = await import('../../src/services/simulationCityActionService.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');
const { buildCashHistory, describeSuggestion } = await import('../../../frontend/src/utils/cashHistoryUi.js');
const component = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/components/state/economy/${name}.jsx`, import.meta.url))).default;
const render = (name, props) => renderInRouter(React.createElement(component(name), props));
const history = (values) => ({ states: [{ id: 3, series: values.map((budget, index) => ({ turnNumber: index + 1, budget })) }, { id: 4, series: [{ turnNumber: 1, budget: 999 }] }] });
const settlement = { budget: 500, after: 620 };

test('istorija ima najviše 12 stvarnih vrijednosti, sadašnju kasu i procjenu iz računice', () => {
  const view = buildCashHistory({ statistics: history(Array.from({ length: 20 }, (_, index) => index * 10)), stateId: 3, turnNumber: 20, settlement });
  assert.equal(view.points.length, 13);
  assert.deepEqual(view.points.slice(-2).map(({ turn, value }) => [turn, value]), [[20, 500], [21, 620]]);
  assert.equal(view.points.filter((point) => point.isEstimate).length, 1);
  assert.equal(view.zero, null);
  assert.match(view.summary, /Od poteza 9 do 20 kasa je išla od 80 EUR do 500 EUR\. Procjena za potez 21 je 620 EUR\./);
  const unknown = buildCashHistory({ statistics: history([1, 2, 3]), stateId: 3, turnNumber: 4, settlement: { budget: 5, after: null } });
  assert.deepEqual([unknown.points.at(-1).value, unknown.estimateLine], [5, '']);
});

test('minus je označen linijom nule, tekstom i u tabeli, a kratka istorija ima vrijednosti umjesto linije', () => {
  const props = { stateId: 3, turnNumber: 4 };
  const negative = render('StateCashHistory', { ...props, statistics: history([100, -50, 20]), settlement: { budget: 30, after: -80 } });
  for (const pattern of [/U minusu/, /is-zero/, /−80 EUR \(minus\)/, /Kasa je u minusu: potez 2; potez 5, procjena/, /<caption>Kasa po potezima/]) assert.match(negative, pattern);
  assert.doesNotMatch(render('StateCashHistory', { ...props, statistics: history([1, 2, 3]), settlement }), /U minusu/);
  const short = render('StateCashHistory', { ...props, turnNumber: 2, statistics: history([100]), settlement });
  assert.doesNotMatch(short, /<svg/);
  assert.match(short, /Potez 1.*100 EUR.*Potez 2, sada.*500 EUR.*Potez 3, procjena.*620 EUR/);
  assert.equal(render('StateCashHistory', { ...props, statistics: null, settlement: { budget: null, after: null } }), '');
});

test('predlog fabrike je stvarna razlika prihoda i nestaje kad je kasa ne može platiti', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(stateId, 100000000);
  const before = await getStateFinanceRecord(simulationId, stateId);
  const build = before.suggestions.find((option) => option.kind === 'build');
  assert.ok(build.gain > 0 && build.cost > 0);
  assert.ok(before.suggestions.length <= 3);
  assert.deepEqual(before.suggestions.map(({ gain }) => gain), before.suggestions.map(({ gain }) => gain).sort((a, b) => b - a));
  await cityActions.buildCityFactory(simulationId, build.cityId, {});
  const built = await getStateFinanceRecord(simulationId, stateId);
  assert.ok(Math.abs(built.incomeForecast.total - before.incomeForecast.total - build.gain) < 1e-6);
  assert.ok(Math.abs(before.state.budget - built.state.budget - build.cost) < 1e-6);

  const upgrade = built.suggestions.find((option) => option.kind === 'upgrade');
  const factory = (await all('SELECT id, xp, city_id FROM simulation_factories WHERE name = ?;', [upgrade.factoryName]))[0];
  const { resolveFactoryLevelThreshold } = await import('../../../shared/economy/index.js');
  await cityActions.investCityFactory(simulationId, upgrade.cityId, factory.id, { points: Math.ceil(resolveFactoryLevelThreshold(upgrade.level) - Number(factory.xp)) });
  const raised = await getStateFinanceRecord(simulationId, stateId);
  assert.ok(Math.abs(raised.incomeForecast.total - built.incomeForecast.total - upgrade.gain) < 1e-6);
  assert.ok(Math.abs(built.state.budget - raised.state.budget - upgrade.cost) < 1e-6);

  await setStateBudget(stateId, 10);
  await run('UPDATE simulation_state_budget_pots SET balance = 2 WHERE state_id = ?;', [stateId]);
  assert.deepEqual((await getStateFinanceRecord(simulationId, stateId)).suggestions, []);
});

test('otplata kredita se predlaže samo kad je kasa pokriva i ima još rata', async () => {
  const { buildEconomySuggestions } = await import('../../src/services/stateFinance/economySuggestionService.js');
  const simulationId = await createEconomySimulation();
  const id = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(id, 100000000);
  const loan = { id: 9, kind: 'imf', lenderName: 'MMF (UN)', status: 'active', nextInstallment: 1000000, remainingInstallments: 4, remainingAmount: 4000000, interestPercent: 9 };
  const list = async (debt) => (await buildEconomySuggestions(simulationId, { id, isConfederation: false }, { imf: [debt], creditsTaken: [] })).filter(({ kind }) => kind === 'repay');
  const [option] = await list(loan);
  assert.equal(option.gain, 1000000);
  assert.deepEqual(describeSuggestion(option), {
    key: 'repay-imf-9', gain: '+1.000.000 EUR po potezu', duty: 'imf-9', action: 'Otvori kredit', title: 'Vrati kredit prije roka: MMF (UN)',
    detail: 'Platiš 4.000.000 EUR odmah i ne plaćaš ratu još 4 poteza.'
  });
  assert.equal((await list({ ...loan, remainingInstallments: 1 })).length, 0);
  assert.equal((await list({ ...loan, remainingAmount: 1e12 })).length, 0);
});

test('predlozi vode na grad i kredit', () => {
  const html = render('StateSuggestions', { simulationId: 7, onOpenDuty() {}, suggestions: [
    { kind: 'upgrade', cityId: 5, stateId: 3, cityName: 'Niš', factoryName: 'Kombinat', level: 4, gain: 1000, cost: 4500 },
    { kind: 'build', cityId: 6, stateId: 3, cityName: 'Bor', gain: 800, cost: 800 }
  ] });
  assert.match(html, /Nivo 4: Kombinat, Niš.*\+1\.000 EUR po potezu.*vraća se za 5 poteza.*cities\/5\?[^"]*tab=factories/);
  assert.match(html, /Nova fabrika: Bor.*vraća se za 1 potez\./);
  assert.equal(render('StateSuggestions', { simulationId: 7, suggestions: [] }), '');
});
