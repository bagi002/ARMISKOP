import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

const { buildDevelopmentCompany, investDevelopmentCompany } = await import('../../src/services/developmentCompany/developmentCompanyActionService.js');
const { loadModernizationCostFactor, loadWeaponDevelopmentCostFactor } = await import('../../src/services/developmentCompany/developmentStatePerks.js');
const { insertUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { saveTechnology } = await import('../../src/repositories/science/technologyRepository.js');
const { applyTurnEconomyMutations } = await import('../../src/repositories/simulationEconomyTurnRepository.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');
const { buildCityRecord, getSimulationEconomyRecord, loadEconomySimulation } = await import('../../src/services/simulationEconomyService.js');
const { insertFactory } = await import('../../src/repositories/simulationCityRepository.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');

async function setup() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await getSimulationEconomyRecord(simulationId);
  const [city] = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ? ORDER BY id;', [simulationId, stateId]);
  await setStateBudget(stateId, 5000000);
  await insertUniversity(simulationId, Number(city.id), { name: 'U', skillWeights: {}, turnNumber: 0, builderStateId: stateId });
  return { simulationId, stateId, cityId: Number(city.id) };
}

// Kompanija sa jednim inženjerom, pa njena korist djeluje.
async function open(game, typeKey, points = 300) {
  const opened = await buildDevelopmentCompany(game.simulationId, game.cityId, { typeKey });
  const company = opened.city.developmentCompanies.find((entry) => entry.typeKey === typeKey);
  await investDevelopmentCompany(game.simulationId, game.cityId, company.id, { points });
  const engineerId = await insertEngineer(game.simulationId, {
    firstName: 'A', lastName: typeKey, skill: 'productivity', level: 3, xp: 200, homeStateId: game.stateId, workStateId: game.stateId,
    universityId: null, universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0,
    profession: 'industry', preference: 'development'
  });
  await run("UPDATE simulation_engineers SET workplace_type = 'development', workplace_id = ? WHERE id = ?;", [company.id, engineerId]);
  return company;
}

const record = async (game) => buildCityRecord(await loadEconomySimulation(game.simulationId), game.cityId);

test('zaključana vrsta kaže granu i nivo, a sa nivoom se otvara pod imenom vrste', async () => {
  const game = await setup();
  await assert.rejects(buildDevelopmentCompany(game.simulationId, game.cityId, { typeKey: 'urban_institute' }),
    { code: 'development_type_locked', message: /granu Gradnja na nivou 4/ });
  const locked = (await record(game)).developmentCompanyOptions.types.find((type) => type.key === 'urban_institute');
  assert.deepEqual([locked.isUnlocked, locked.unlockLabel, locked.currentLevel], [false, 'Gradnja', 0]);
  await saveTechnology(game.simulationId, game.stateId, 'construction', { points: 1e9, level: 4 });
  const opened = await buildDevelopmentCompany(game.simulationId, game.cityId, { typeKey: 'urban_institute' });
  assert.match(opened.city.developmentCompanies[0].name, /^Urbanistički zavod /);
});

test('koristi grada važe u prikazu, procjeni i obračunu', async () => {
  const game = await setup();
  await saveTechnology(game.simulationId, game.stateId, 'construction', { points: 1e9, level: 4 });
  await saveTechnology(game.simulationId, game.stateId, 'industry', { points: 1e9, level: 5 });
  await insertFactory(game.simulationId, game.cityId, { name: 'F', turnNumber: 0 });
  await run('UPDATE simulation_cities SET infrastructure = 100, population = 100000 WHERE id = ?;', [game.cityId]);
  const before = (await record(game)).city;
  await open(game, 'urban_institute');
  await open(game, 'automation_institute');
  const { city } = await record(game);
  assert.ok(city.factories[0].capacity < before.factories[0].capacity);
  assert.ok(Math.abs(city.infrastructureDecayFactor - 0.85) < 1e-9);

  const expected = (await loadStateTurnIncomes(game.simulationId)).incomes.get(game.stateId);
  await run('UPDATE simulations SET turn_number = 1 WHERE id = ?;', [game.simulationId]);
  await applyTurnEconomyMutations(game.simulationId, 1);
  const [row] = await all('SELECT infrastructure FROM simulation_cities WHERE id = ?;', [game.cityId]);
  assert.ok(Math.abs(Number(row.infrastructure) - 100 * (1 - 0.02 * 0.85)) < 1e-6);
  const [paid] = await all(
    "SELECT SUM(amount) AS total FROM simulation_state_turn_incomes WHERE state_id = ? AND category = 'development_company_income';",
    [game.stateId]
  );
  assert.ok(Math.abs(Number(paid.total) - expected.developmentIncome) < 0.01);
});

test('medicinska oprema smanjuje smrtnost grada', async () => {
  const deaths = async (withCompany) => {
    const game = await setup();
    await saveTechnology(game.simulationId, game.stateId, 'medicine', { points: 1e9, level: 5 });
    await run('UPDATE simulation_cities SET population = 1000000 WHERE id = ?;', [game.cityId]);
    if (withCompany) await open(game, 'medical_equipment_institute');
    await run('UPDATE simulations SET turn_number = 1 WHERE id = ?;', [game.simulationId]);
    await applyTurnEconomyMutations(game.simulationId, 1);
    return Number((await all('SELECT last_deaths FROM simulation_cities WHERE id = ?;', [game.cityId]))[0].last_deaths);
  };
  assert.ok(await deaths(true) < await deaths(false));
});

test('vojni biro i raketni zavod sniženje daju samo svojoj državi', async () => {
  const game = await setup();
  await saveTechnology(game.simulationId, game.stateId, 'military', { points: 1e9, level: 5 });
  const base = await loadModernizationCostFactor(game.simulationId, game.stateId);
  assert.equal(await loadWeaponDevelopmentCostFactor(game.simulationId, game.stateId), 1);
  await open(game, 'military_bureau');
  await open(game, 'rocket_institute');
  assert.ok(await loadModernizationCostFactor(game.simulationId, game.stateId) < base);
  assert.ok(await loadWeaponDevelopmentCostFactor(game.simulationId, game.stateId) < 1);
  const other = await stateIdByName(game.simulationId, 'Jug').catch(() => null);
  if (other) assert.equal(await loadWeaponDevelopmentCostFactor(game.simulationId, other), 1);
});

test('kompanije prate grad pri ulasku i izlasku iz konfederacije (#1183)', async () => {
  const game = await setup();
  await saveTechnology(game.simulationId, game.stateId, 'military', { points: 1e9, level: 5 });
  await open(game, 'rocket_institute');
  const otherId = Number((await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND id <> ? ORDER BY id LIMIT 1;', [game.simulationId, game.stateId]
  ))[0].id);
  const factorOf = (stateId) => loadWeaponDevelopmentCostFactor(game.simulationId, stateId);
  assert.equal(await factorOf(otherId), 1);
  await run(
    'INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);',
    [game.simulationId, otherId, game.stateId]
  );
  assert.ok(await factorOf(otherId) < 1);
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ?;', [game.simulationId]);
  assert.equal(await factorOf(otherId), 1);
  assert.ok(await factorOf(game.stateId) < 1);
});

test('medicina i medicinska oprema zajedno ne spuštaju smrtnost ispod granice', async () => {
  const deaths = async (withCompany) => {
    const game = await setup();
    await saveTechnology(game.simulationId, game.stateId, 'medicine', { points: 1e12, level: 11 });
    await run('UPDATE simulation_cities SET population = 1000000 WHERE id = ?;', [game.cityId]);
    if (withCompany) await open(game, 'medical_equipment_institute', 1500);
    await run('UPDATE simulations SET turn_number = 1 WHERE id = ?;', [game.simulationId]);
    await applyTurnEconomyMutations(game.simulationId, 1);
    return Number((await all('SELECT last_deaths FROM simulation_cities WHERE id = ?;', [game.cityId]))[0].last_deaths);
  };
  // Grana sama daje 1 / 1,33 = 0,752; sa opremom ne ide ispod 0,75.
  const alone = await deaths(false);
  const both = await deaths(true);
  assert.ok(both <= alone && both >= alone * (0.75 / (1 / 1.33)) - 2);
});
