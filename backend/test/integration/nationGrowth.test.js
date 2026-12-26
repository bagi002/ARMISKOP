import assert from 'node:assert/strict';
import test from 'node:test';
import { raiseBirthShare, resolveBirthShareInvestmentCost } from '../../../shared/economy/index.js';
import {
  INFRASTRUCTURE_DIRECTIVE_POLICY, NATION_GROWTH, NATION_GROWTH_GOAL, affordableBirthPoints, applyNationBudget,
  planInfrastructureMinister, planStateBudget, removeNationShift, resolveNationGrowth
} from '../../../shared/government/index.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// Ulaganje u svoju naciju dok nema vecinu u gradovima drzave (REQ-SW-934, REQ-SW-935, Issue #423).
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');
const { loadNationGrowth } = await import('../../src/services/nationality/nationGrowthService.js');
const { presentStateGoalsForViewer } = await import('../../src/services/government/nationalGoalBiasService.js');
const { applyMinisterTurns } = await import('../../src/services/government/ministerTurnService.js');
const { saveMinistryDirective, listMinistryReports } = await import('../../src/repositories/simulationMinistryDirectiveRepository.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');

const growth = (own, extra = {}) => resolveNationGrowth({ ownPopulation: own, totalPopulation: 100, ...extra });
const directive = (extra = {}) => ({ ...INFRASTRUCTURE_DIRECTIVE_POLICY.defaultDirective(), enabled: true, ...extra });
const city = (id, extra = {}) => ({
  id, name: `G${id}`, population: 10000, infrastructure: 100, unemploymentPercent: 5, isOccupied: false,
  ownSharePercent: 30, birthPercent: 20, costFactor: 1, ...extra
});
const births = (plan) => plan.actions.filter((action) => action.type === 'birth_share');
const costSum = (actions) => actions.reduce((sum, action) => sum + action.cost, 0);

test('prag 50%, histereza do 55%, jacina srazmjerna manjku, rat upola', () => {
  assert.equal(growth(50), null);
  assert.equal(growth(52), null);
  assert.ok(growth(52, { wasActive: true }));
  assert.equal(growth(55, { wasActive: true }), null);
  assert.equal(resolveNationGrowth({}), null);
  assert.ok(growth(10).potShare > growth(40).potShare && growth(10).budgetPoints > growth(40).budgetPoints);
  assert.ok(growth(0).potShare <= NATION_GROWTH.maxPotShare);
  const war = growth(20, { atWar: true });
  assert.ok(Math.abs(war.potShare - growth(20).potShare / 2) < 0.011);
  assert.equal(war.budgetPoints, 0);
});

test('poeni za iznos su inverz nepromijenjene cijene ulaganja', () => {
  const target = city(1, { birthPercent: 35, population: 12345, costFactor: 0.8 });
  const points = affordableBirthPoints(target, 5000);
  assert.ok(Math.abs(resolveBirthShareInvestmentCost(35, 12345, points) * 0.8 - 5000) < 1e-6);
});

test('ministar: ulaganje u naciju prvo, najvise 75% dozvoljenog; bez cilja plan je isti', () => {
  const cities = [city(1, { infrastructure: 40 }), city(2, { infrastructure: 40 })];
  const plan = planInfrastructureMinister({ cities, pot: 40000, nation: { ...growth(30), isAi: true }, directive: directive() });
  assert.equal(plan.actions[0].goal, NATION_GROWTH_GOAL);
  assert.ok(plan.actions[0].goalLabel && plan.actions[0].reason.includes('30.0%'));
  assert.ok(plan.spent <= plan.available + 1e-6);
  const spent = costSum(births(plan));
  assert.ok(Math.abs(spent - plan.available * growth(30).potShare) < 60, `${spent}`);

  const rich = planInfrastructureMinister({ cities: [city(1, { infrastructure: 150 })], pot: 40000, nation: { ...growth(30), isAi: true }, directive: directive() });
  assert.equal(births(rich).length, 1, 'ostatak dopunjava istu akciju');
  assert.ok(costSum(births(rich)) > rich.available * growth(30).potShare && costSum(births(rich)) <= rich.available * 0.75 + 1e-6);

  assert.deepEqual(
    planInfrastructureMinister({ cities, pot: 40000, directive: directive() }),
    planInfrastructureMinister({ cities, pot: 40000, nation: null, directive: directive() })
  );
  assert.equal(births(planInfrastructureMinister({ cities, pot: 40000, directive: directive() })).length, 0);
});

test('izbor grada: blize vecini, veci i oduzeti imaju prednost', () => {
  const first = (cities) => births(planInfrastructureMinister({ cities, pot: 2000, nation: { ...growth(30), isAi: true }, directive: directive() }))[0].cityId;
  assert.equal(first([city(1, { ownSharePercent: 10 }), city(2, { ownSharePercent: 45 })]), 2);
  assert.equal(first([city(1), city(2, { population: 40000 })]), 2);
  assert.equal(first([city(1), city(2, { isTaken: true })]), 2);
});

test('iskljuceni gradovi: AI drzava ulaze u zvanicno svoje, igrac slijedi mandat', () => {
  const cities = [city(1), city(2, { isOccupied: true })];
  const picked = (isAi) => births(planInfrastructureMinister({
    cities, pot: 90000, nation: { ...growth(30), isAi }, directive: directive({ skipOccupied: false, excludedCityIds: [1, 2] })
  })).map((action) => action.cityId);
  assert.deepEqual(picked(true), [1]);
  assert.deepEqual(picked(false), []);
});

const SHARES = { military: 50, education: 30, industry: 10, infrastructure: 5, foreign: 5 };
const ZERO = { military: 0, education: 0, industry: 0, infrastructure: 0, foreign: 0 };
const line = (key, mandatory = 0, extra = {}) => ({ key, share: SHARES[key], mandatory, reasons: [], priority: null, ...extra });
const basePlan = (extra = {}) => ({ shares: SHARES, notes: [], lines: Object.keys(SHARES).map((key) => line(key, 0, extra[key])) });

test('budzet: pomak samo iz civilnih kasa, Vojska ista, obavezno zasticeno', () => {
  const nation = { ...growth(20), remainingCost: 1e9 };
  const forecast = { expectedIncome: 1000, cycleTurns: 4 };
  const plan = applyNationBudget(basePlan(), nation, forecast);
  assert.equal(plan.shares.military, 50);
  assert.equal(plan.shares.infrastructure, 5 + nation.budgetPoints);
  assert.equal(Object.values(plan.shares).reduce((sum, value) => sum + value, 0), 100);
  assert.ok(plan.notes.at(-1).includes('Vojska ostaje 50%'));
  const tight = applyNationBudget(basePlan({ education: { mandatory: 1120 }, industry: { priority: { need: 1 } } }), nation, forecast);
  assert.equal(tight.shares.education, 29, 'polovina od 2 p.p. iznad obaveza');
  assert.equal(tight.shares.industry, 10);
  const saved = applyNationBudget(basePlan(), nation, { ...forecast, mandatoryNext: { education: 300, industry: 100 } });
  assert.deepEqual([saved.shares.education, saved.shares.industry], [30, 10], 'ustedjevina ne oslobadja priliv za tekuce obaveze');
  const same = basePlan();
  assert.equal(applyNationBudget(same, { ...growth(20, { atWar: true }), remainingCost: 1e9 }, forecast), same);
  assert.equal(applyNationBudget(same, { ...nation, remainingCost: 0 }, forecast), same);
  assert.equal(applyNationBudget(same, null, forecast), same);
});

test('budzet: pomak se ne gomila kroz inerciju i ne smanjuje Vojsku u narednim ciklusima', () => {
  const proposal = (desired) => ({ desired, invests: false, reasons: [] });
  const input = {
    cycleTurns: 4, expectedIncome: 1000, balances: ZERO, mandatoryNext: ZERO, profile: 'militaristic', inertia: true,
    proposals: { military: proposal(9000), education: proposal(2000), industry: proposal(500), infrastructure: proposal(100), foreign: proposal(50) }
  };
  const nation = { ...growth(20), remainingCost: 1e9 };
  let plain = SHARES;
  let shifted = SHARES;
  let cycle = null;
  for (let index = 0; index < 5; index += 1) {
    plain = planStateBudget({ ...input, shares: plain }).shares;
    const plan = applyNationBudget(planStateBudget({ ...input, shares: removeNationShift(shifted, cycle) }), nation, input);
    shifted = plan.shares;
    cycle = { applied: true, decision: { shares: shifted, nationShift: plan.nationShift } };
    assert.equal(shifted.military, plain.military);
    assert.ok(shifted.infrastructure > plain.infrastructure);
  }
  const manual = { ...shifted, military: shifted.military - 1, foreign: shifted.foreign + 1 };
  assert.equal(removeNationShift(manual, cycle), manual);
});

async function setup(ownShare) {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const otherId = await stateIdByName(simulationId, 'Jug');
  await setStateBudget([stateId, otherId], 1000000);
  const own = await nationalityOf(stateId);
  const other = await nationalityOf(otherId);
  const cities = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id;', [stateId]);
  for (const { id } of cities) {
    await run('UPDATE simulation_cities SET population = 10000 WHERE id = ?;', [id]);
    await run('DELETE FROM simulation_city_population_nationalities WHERE city_id = ?;', [id]);
    await run('DELETE FROM simulation_city_birth_shares WHERE city_id = ?;', [id]);
    for (const [nation, share] of [[own, ownShare], [other, 100 - ownShare]]) {
      await run('INSERT INTO simulation_city_population_nationalities (simulation_id, city_id, nationality_id, population) VALUES (?, ?, ?, ?);', [simulationId, id, nation, share * 100]);
      await run('INSERT INTO simulation_city_birth_shares (simulation_id, city_id, nationality_id, percent) VALUES (?, ?, ?, ?);', [simulationId, id, nation, share]);
    }
  }
  await saveMinistryDirective({ simulationId, stateId, ministry: 'infrastructure', directive: directive(), turnNumber: 0 });
  const birthSum = async () => Number((await all('SELECT SUM(percent) AS total FROM simulation_city_birth_shares WHERE nationality_id = ? AND city_id IN (SELECT id FROM simulation_cities WHERE state_id = ?);', [own, stateId]))[0].total);
  return { simulationId, stateId, otherId, own, birthSum };
}

test('potez: manjinska nacija ulaze iz kase Infrastruktura, izvjestaj i cilj to pokazuju', async () => {
  const { simulationId, stateId, own, birthSum } = await setup(30);
  const before = await birthSum();
  const pots = await loadPotBalances(stateId);
  await applyMinisterTurns(simulationId, 1);
  const [report] = await listMinistryReports(stateId, 'infrastructure', 1);
  assert.ok(births(report).length > 0);
  const after = await birthSum();
  assert.ok(Math.abs(after - before - births(report).reduce((sum, action) => sum + action.points, 0)) < 1e-6);
  const left = await loadPotBalances(stateId);
  assert.ok(left.infrastructure >= 0 && pots.infrastructure - left.infrastructure >= costSum(births(report)) - 1);
  assert.equal(left.military, pots.military);
  const goals = await presentStateGoalsForViewer(simulationId, stateId, { canView: true });
  assert.equal(goals.at(-1).kind, 'grow_nation');

  // Histereza: na 52% cilj traje jer je bio u posljednjem izvjestaju; bez izvjestaja ne pocinje.
  await run('UPDATE simulation_city_population_nationalities SET population = CASE WHEN nationality_id = ? THEN 5200 ELSE 4800 END WHERE city_id IN (SELECT id FROM simulation_cities WHERE state_id = ?);', [own, stateId]);
  assert.ok(await loadNationGrowth(simulationId, stateId));
  await run('DELETE FROM simulation_mandate_reports WHERE state_id = ?;', [stateId]);
  assert.equal(await loadNationGrowth(simulationId, stateId), null);
});

test('drzava sa vecinom, konfederacija, UN i drzava bez nacije nemaju cilj; rat prepolovi udio', async () => {
  const major = await setup(70);
  const before = await major.birthSum();
  await applyMinisterTurns(major.simulationId, 1);
  assert.equal(await major.birthSum(), before);
  assert.equal(await loadNationGrowth(major.simulationId, major.stateId), null);

  const { simulationId, stateId, otherId } = await setup(30);
  const peace = await loadNationGrowth(simulationId, stateId);
  await insertSimulationWar(simulationId, { name: 'Rat', sideAName: 'Sever', sideBName: 'Jug', sideAParticipantIds: [stateId], sideBParticipantIds: [otherId] });
  const war = await loadNationGrowth(simulationId, stateId);
  assert.ok(war.atWar && war.potShare < peace.potShare && war.budgetPoints === 0);
  for (const change of ['is_confederation = 1', 'is_confederation = 0, is_un_entity = 1', 'is_un_entity = 0, nationality_id = NULL']) {
    await run(`UPDATE simulation_states SET ${change} WHERE id = ?;`, [stateId]);
    assert.equal(await loadNationGrowth(simulationId, stateId), null, change);
  }
});

test('udio u rodjenima poslije ulaganja ostaje zbir 100', () => {
  const shares = raiseBirthShare(new Map([[1, 23.4], [2, 76.6]]), 1, 1.137);
  assert.ok(Math.abs([...shares.values()].reduce((sum, value) => sum + value, 0) - 100) < 1e-9);
});
