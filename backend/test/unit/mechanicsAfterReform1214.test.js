import test from 'node:test';
import assert from 'node:assert/strict';
import { planMinistry, resolveTuning } from '../../../shared/government/index.js';
import { listScienceProjects, resolveIncomingResearchers } from '../../../shared/government/scienceMinisterPolicy.js';
import { buildStateStatisticsExtras } from '../../src/models/simulationStatisticsExtrasModel.js';
import { detectFinanceChanges } from '../../src/chronicle/chronicleFinanceDetectors.js';

const labor = (unemploymentPercent) => ({ residents: 100000, unemploymentPercent, shortagePercent: 0 });
const university = (id) => ({ id, name: `U${id}`, level: 5, xp: 10000 });
const scienceCities = (science, states) => Array.from({ length: states }, (_, index) => ({
  id: index + 1, stateId: index + 1, name: `G${index + 1}`, isOccupied: false, science,
  universities: [university(index + 1)],
  centers: index === 0 ? [{ id: 1, name: 'C', xp: 0, places: 100, researchers: 0, universityLevel: 5 }] : []
}));

test('REQ-SW-1781: inženjeri konfederacije broje se jednom, bez obzira na broj članica', () => {
  const science = { wage: 1000, factoryWage: 100, waiting: 30, engineers: 0 };
  assert.equal(resolveIncomingResearchers(scienceCities(science, 1)), 0);
  assert.equal(resolveIncomingResearchers(scienceCities(science, 6)), 0);
  assert.equal(listScienceProjects(scienceCities(science, 6)).filter((entry) => entry.type === 'build').length, 0);
});

test('REQ-SW-1785: "Prvo ovdje" stavlja centar prioritetnog grada ispred ostalih', () => {
  const science = { wage: 1000, factoryWage: 100, waiting: 30, engineers: 0 };
  const cities = scienceCities(science, 3).map((city) => ({ ...city, centers: [], isPriority: city.id === 3 }));
  assert.equal(listScienceProjects(cities)[0].cityId, 3);
});

test('REQ-SW-1783: prva fabrika iz viška koristi popust tehnologije gradnje', () => {
  const city = {
    id: 1, name: 'G', isOccupied: false, ownSharePercent: 100, population: 20000, factories: [], buildCostFactor: 0.5
  };
  const directive = { enabled: true, goals: [], budgetSharePercent: 100 };
  const plan = planMinistry('industry', { pot: 1_000_000, cities: [city] }, directive);
  const full = planMinistry('industry', { pot: 1_000_000, cities: [{ ...city, buildCostFactor: 1 }] }, directive);
  assert.equal(plan.actions[0].cost, full.actions[0].cost / 2);
});

test('REQ-SW-1784: pri zategnutom tržištu premijer ne gasi razvojne kompanije', () => {
  assert.deepEqual(resolveTuning('balanced', labor(1), 3).extraGoals, { industry: ['development'] });
  assert.deepEqual(resolveTuning('balanced', labor(20), 3).extraGoals, {});
});

test('REQ-SW-1787: statistika broji kompanije, centre i inženjere, a konfederacija zbir članica', () => {
  const result = buildStateStatisticsExtras({
    stateIds: [1, 2], cities: [{ id: 10, stateId: 2, population: 1000, infrastructure: 1 }],
    employment: [{ employed: 500, unemployed: 500 }], factoryCounts: new Map(), universityCounts: new Map(),
    soldiersByState: new Map(), companyCounts: new Map([[10, 2]]), centerCounts: new Map([[10, 1]]),
    engineersByState: new Map([[2, 7]]), memberships: [{ confederation_state_id: 1, member_state_id: 2 }]
  });
  for (const id of [1, 2]) {
    const entry = result.get(id);
    assert.deepEqual([entry.developmentCompanyCount, entry.scienceCenterCount, entry.engineerCount], [2, 1, 7]);
  }
});

test('REQ-SW-1788: Hronika javlja najveća ulaganja u kompanije i centre', () => {
  const state = { id: 1, name: 'A' };
  const ledger = ['development_company_investment', 'science_center_investment']
    .map((category) => ({ category, state, amount: 100000 }));
  const types = detectFinanceChanges(null, { transfers: [], ledger }, 5).map((event) => event.type);
  assert.deepEqual(types.sort(), ['company_investment_leaders', 'science_investment_leaders']);
});
