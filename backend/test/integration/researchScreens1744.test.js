import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

// REQ-SW-1744, 1746, 1748, 1749: čitanja za spisak kompanija, univerzitete, dosije i statistiku.
const { getSimulationDevelopmentCompaniesRecord } = await import('../../src/services/developmentCompany/developmentWorldService.js');
const { getSimulationUniversitiesRecord } = await import('../../src/services/education/universityWorldService.js');
const { getSimulationEngineerRecord } = await import('../../src/services/education/engineerReadService.js');
const { getSimulationStatisticsRecord } = await import('../../src/services/simulationStatisticsService.js');
const { recordTurnSnapshot } = await import('../../src/repositories/simulationStatisticsRepository.js');

test('kompanija, centar i inženjer se vide na spiskovima, a statistika ima nove pokazatelje', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id LIMIT 1;', [stateId]);
  const { lastID: universityId } = await run(
    "INSERT INTO simulation_universities (simulation_id, city_id, name, xp, built_turn, skill_weights) VALUES (?, ?, 'Univerzitet', 1000, 0, NULL);",
    [simulationId, city.id]
  );
  await run(
    "INSERT INTO simulation_science_centers (simulation_id, city_id, university_id, xp, branch, built_turn) VALUES (?, ?, ?, 100, 'computing', 0);",
    [simulationId, city.id, universityId]
  );
  const { lastID: companyId } = await run(
    "INSERT INTO simulation_development_companies (simulation_id, city_id, type_key, name, xp, built_turn) VALUES (?, ?, 'design_bureau', 'Biro', 100, 0);",
    [simulationId, city.id]
  );
  const { lastID: engineerId } = await run(
    `INSERT INTO simulation_engineers (simulation_id, first_name, last_name, skill, level, xp, home_state_id, work_state_id,
       graduated_turn, joined_factory_turn, arrived_state_turn, profession, preference, workplace_type, workplace_id, nationality_state_id)
     VALUES (?, 'Ana', 'Ilić', 'productivity', 1, 0, ?, ?, 0, 0, 0, 'medicine', 'development', 'development', ?, ?);`,
    [simulationId, stateId, stateId, companyId, stateId]
  );

  const { companies } = await getSimulationDevelopmentCompaniesRecord(simulationId);
  assert.equal(companies.length, 1);
  assert.deepEqual([companies[0].stateName, companies[0].filledSeats, companies[0].engineers.length], ['Sever', 1, 1]);
  assert.ok(companies[0].income > 0);

  const [university] = (await getSimulationUniversitiesRecord(simulationId)).universities;
  assert.equal(university.center.branch, 'computing');
  assert.ok(Math.abs(Object.values(university.professionShares).reduce((sum, share) => sum + share, 0) - 1) < 1e-9);

  const { engineer } = await getSimulationEngineerRecord(simulationId, engineerId);
  assert.equal(engineer.workplaceKind, 'development');
  assert.equal(engineer.workOutput.isOffProfession, true);
  assert.ok(Math.abs(engineer.workOutput.income - companies[0].income) < 1e-6);

  await recordTurnSnapshot(simulationId);
  await run('UPDATE simulations SET turn_number = turn_number + 1 WHERE id = ?;', [simulationId]);
  const [point] = (await getSimulationStatisticsRecord(simulationId)).states.find((state) => state.id === stateId).series;
  assert.deepEqual([point.developmentIncome, point.scienceSpending, point.technologyLevels], [0, 0, 0]);
});
