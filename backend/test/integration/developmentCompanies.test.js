import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

const { buildDevelopmentCompany, investDevelopmentCompany } = await import('../../src/services/developmentCompany/developmentCompanyActionService.js');
const { insertUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { applyTurnEconomyMutations } = await import('../../src/repositories/simulationEconomyTurnRepository.js');
const { getSimulationEconomyRecord } = await import('../../src/services/simulationEconomyService.js');

async function setup() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await getSimulationEconomyRecord(simulationId);
  const [city] = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ? ORDER BY id;', [simulationId, stateId]);
  await setStateBudget(stateId, 1000000);
  return { simulationId, stateId, cityId: Number(city.id) };
}

test('otvaranje traži univerzitet, naplaćuje se iz industrije, a XP opada u potezu', async () => {
  const { simulationId, stateId, cityId } = await setup();
  await assert.rejects(buildDevelopmentCompany(simulationId, cityId, { typeKey: 'design_bureau' }), { code: 'university_required' });
  await insertUniversity(simulationId, cityId, { name: 'U', skillWeights: {}, turnNumber: 0, builderStateId: stateId });

  const opened = await buildDevelopmentCompany(simulationId, cityId, { typeKey: 'design_bureau' });
  const [company] = opened.city.developmentCompanies;
  assert.equal(company.seats, 5);
  assert.equal(company.income, 0);
  assert.equal(opened.developmentCompanyOptions.types[0].buildCost, 150000);

  const invested = await investDevelopmentCompany(simulationId, cityId, company.id, { points: 300 });
  assert.equal(invested.city.developmentCompanies[0].level, 3);
  const [spent] = await all(
    "SELECT SUM(amount) AS total FROM simulation_state_turn_expenses WHERE state_id = ? AND category = 'development_company_investment';",
    [stateId]
  );
  assert.equal(Number(spent.total), 100000 + 300 * 300);

  await run('UPDATE simulations SET turn_number = turn_number + 1 WHERE id = ?;', [simulationId]);
  await applyTurnEconomyMutations(simulationId, 1);
  const [row] = await all('SELECT xp FROM simulation_development_companies WHERE id = ?;', [company.id]);
  assert.equal(Number(row.xp), 300 * 0.985);
});
