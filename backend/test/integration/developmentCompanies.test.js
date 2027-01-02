import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

const { buildDevelopmentCompany, investDevelopmentCompany } = await import('../../src/services/developmentCompany/developmentCompanyActionService.js');
const { insertUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { applyTurnEconomyMutations } = await import('../../src/repositories/simulationEconomyTurnRepository.js');
const { getSimulationEconomyRecord } = await import('../../src/services/simulationEconomyService.js');
const { insertFactory } = await import('../../src/repositories/simulationCityRepository.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { applyTurnEducationMutations } = await import('../../src/services/educationTurn/educationTurnService.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');
const { buildMarketPlaces } = await import('../../src/services/educationTurn/marketPlaces.js');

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

test('inženjeri sami pune kompaniju, fabrika poslije prelaza prima 1 + nivo, a procjena je jednaka obračunu', async () => {
  const { simulationId, stateId, cityId } = await setup();
  await insertUniversity(simulationId, cityId, { name: 'U', skillWeights: {}, turnNumber: 0, builderStateId: stateId });
  await buildDevelopmentCompany(simulationId, cityId, { typeKey: 'design_bureau' });
  const factoryId = await insertFactory(simulationId, cityId, { name: 'F', turnNumber: 0 });
  for (let index = 0; index < 6; index += 1) {
    const id = await insertEngineer(simulationId, {
      firstName: 'A', lastName: `B${index}`, skill: 'productivity', level: 3, xp: 200, homeStateId: stateId, workStateId: stateId,
      universityId: null, universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0,
      profession: 'construction', preference: 'development'
    });
    await run('UPDATE simulation_engineers SET factory_id = ?, joined_factory_turn = 0 WHERE id = ?;', [factoryId, id]);
  }

  await run('UPDATE simulations SET turn_number = 1 WHERE id = ?;', [simulationId]);
  await applyTurnEducationMutations(simulationId, 1);
  const inFactory = async () => Number((await all('SELECT COUNT(*) AS n FROM simulation_engineers WHERE factory_id = ?;', [factoryId]))[0].n);
  assert.equal(await inFactory(), 6, 'za vrijeme prelaza niko ne mora otići');

  await run('UPDATE simulations SET turn_number = 9 WHERE id = ?;', [simulationId]);
  await applyTurnEducationMutations(simulationId, 9);
  const left = await inFactory();
  assert.ok(left <= 2, 'fabrika nivoa 1 ima 2 mjesta');
  const [{ n }] = await all("SELECT COUNT(*) AS n FROM simulation_engineers WHERE simulation_id = ? AND workplace_type = 'development';", [simulationId]);
  assert.ok(Number(n) >= 4 && Number(n) <= 5, 'višak je u kompaniji, u kojoj ima 5 mjesta');
  assert.equal(left + Number(n), 6, 'niko ne gubi inženjere i ne ostaje bez posla');

  const expected = (await loadStateTurnIncomes(simulationId)).incomes.get(stateId).developmentIncome;
  assert.ok(expected > 0);
  await applyTurnEconomyMutations(simulationId, 9);
  const [row] = await all(
    "SELECT SUM(amount) AS total FROM simulation_state_turn_incomes WHERE state_id = ? AND category = 'development_company_income';",
    [stateId]
  );
  assert.ok(Math.abs(Number(row.total) - expected) < 0.01);
});

test('računarstvo zemlje diže prihod razvojne kompanije u obračunu, prikazu i na tržištu', async () => {
  const { simulationId, stateId, cityId } = await setup();
  await insertUniversity(simulationId, cityId, { name: 'U', skillWeights: {}, turnNumber: 0, builderStateId: stateId });
  const opened = await buildDevelopmentCompany(simulationId, cityId, { typeKey: 'design_bureau' });
  const companyId = opened.city.developmentCompanies[0].id;
  const id = await insertEngineer(simulationId, {
    firstName: 'A', lastName: 'R', skill: 'development', level: 1, xp: 0, homeStateId: stateId, workStateId: stateId,
    universityId: null, universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: null,
    profession: 'construction', preference: 'development'
  });
  await run("UPDATE simulation_engineers SET workplace_type = 'development', workplace_id = ? WHERE id = ?;", [companyId, id]);
  const incomeNow = async () => (await loadStateTurnIncomes(simulationId)).incomes.get(stateId).developmentIncome;
  assert.equal(await incomeNow(), 250);

  await run("INSERT INTO simulation_technology (simulation_id, state_id, branch, points, level) VALUES (?, ?, 'computing', 0, 2);", [simulationId, stateId]);
  assert.ok(Math.abs((await incomeNow()) - 250 * 1.07) < 1e-9);
  const [place] = (await buildMarketPlaces({ simulationId, cityById: new Map([[cityId, { id: cityId, stateId }]]), map: null, engineers: [] }))
    .filter((entry) => entry.type === 'development');
  assert.ok(Math.abs(place.data.computing - 1.07) < 1e-9);
});
