import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationArmyStructureById } = await import('../../src/repositories/simulationArmyStructureReadRepository.js');

// REQ-SW-1511 (Issue #1143): vojska nosi prosjek ponude koja je sada na tržištu, bez povučenih i tuđih proizvoda.
async function addCompany(simulationId, code) {
  const { lastID } = await run(
    `INSERT INTO simulation_companies (simulation_id, profile_code, name, naming_style, mission_code, mission_title, mission_text, goal_weights)
     VALUES (?, ?, ?, 'x', 'x', 'x', 'x', '{}');`, [simulationId, code, code]);
  return lastID;
}

const addProduct = (simulationId, companyId, name, category, attack, phase, salesStatus) => run(
  `INSERT INTO simulation_company_products (simulation_id, company_id, family, name, category, attack, defense, health, phase, sales_status)
   VALUES (?, ?, ?, ?, ?, ?, 30, 30, ?, ?);`, [simulationId, companyId, name, name, category, attack, phase, salesStatus]);

test('prosjek poena ponude stiže uz vojsku', async () => {
  const simulationId = await createEconomySimulation();
  const otherId = await createEconomySimulation();
  await run('DELETE FROM simulation_company_products WHERE simulation_id IN (?, ?);', [simulationId, otherId]);
  const companyId = await addCompany(simulationId, 'T1143');
  await addProduct(simulationId, companyId, 'A', 'tanks', 30, 'maturity', 'regular');
  await addProduct(simulationId, companyId, 'B', 'tanks', 90, 'decline', 'discounted');
  await addProduct(simulationId, companyId, 'C', 'tanks', 900, 'archived', 'withdrawn');
  await addProduct(simulationId, companyId, 'D', 'pvo', 60, 'decline', 'unavailable');
  await addProduct(otherId, await addCompany(otherId, 'T1144'), 'E', 'tanks', 900, 'maturity', 'regular');

  const { lastID } = await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [simulationId, await stateIdByName(simulationId, 'Sever'), 'Vojska']);
  const { marketPoints } = await findSimulationArmyStructureById(simulationId, lastID);
  assert.deepEqual(Object.keys(marketPoints), ['tanks']);
  assert.ok(Math.abs(marketPoints.tanks - (60 + 30 * 0.8 + 30 * 0.3) / 3) < 1e-9);
});
