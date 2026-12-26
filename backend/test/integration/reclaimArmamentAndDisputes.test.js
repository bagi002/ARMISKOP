import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RECLAIM_ARMAMENT, capReclaimDesire, disputeRelationDelta, planStateBudget, planStrategyProfile, resolveMilitaryDesire,
  resolveReclaimArmament, resolveReclaimStrength, sharesActiveEnemy
} from '../../../shared/government/index.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { loadStateGoalBias, presentStateGoalsForViewer } = await import('../../src/services/government/nationalGoalBiasService.js');
const { loadTerritorialDisputes } = await import('../../src/services/government/territorialDisputeService.js');
const { applyReclaimBudget } = await import('../../src/services/premier/reclaimBudgetAdjust.js');
const { applyDiplomacyTurn } = await import('../../src/repositories/diplomacy/diplomacyTurnRepository.js');
const { loadRelationForecaster } = await import('../../src/services/embassy/relationForecastService.js');
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');

// Jacanje vojske za oslobodjenje gradova i sporovi ustanickih drzava (REQ-SW-926..930, Issue #415).

const SHARES = { military: 40, education: 20, industry: 20, infrastructure: 20, foreign: 0 };
const ZERO = { military: 0, education: 0, industry: 0, infrastructure: 0, foreign: 0 };

function budgetInput(overrides = {}) {
  const proposal = (desired) => ({ desired, invests: false, reasons: [] });
  return {
    cycleTurns: 4, expectedIncome: 1000, shares: SHARES, balances: ZERO, mandatoryNext: ZERO, profile: 'militaristic',
    proposals: { military: proposal(9000), education: proposal(2000), industry: proposal(2000), infrastructure: proposal(2000), foreign: proposal(0) },
    situation: { factors: { military: 1, education: 1, industry: 1, infrastructure: 1, foreign: 1 }, reasons: [] }, ...overrides
  };
}

async function setShare(simulationId, cityId, nationalityId, share) {
  const [city] = await all('SELECT population FROM simulation_cities WHERE id = ?;', [cityId]);
  await run('DELETE FROM simulation_city_population_nationalities WHERE city_id = ? AND nationality_id = ?;', [cityId, nationalityId]);
  await run('INSERT INTO simulation_city_population_nationalities (simulation_id, city_id, nationality_id, population) VALUES (?, ?, ?, ?);',
    [simulationId, cityId, nationalityId, Math.ceil(city.population * share)]);
}

// Maticna drzava Sever, ustanici Jug i Zapad; svaki drzi po jedan njen grad.
async function createRebels() {
  const simulationId = await createEconomySimulation();
  const mother = await stateIdByName(simulationId, 'Sever');
  const left = await stateIdByName(simulationId, 'Jug');
  const right = Number((await run(
    "INSERT INTO simulation_states (simulation_id, name, starting_budget, territories) VALUES (?, 'Zapad', 0, 0);", [simulationId]
  )).lastID);
  await nationalityOf(left);
  const [spare] = await all('SELECT nationality_id AS id FROM simulation_states WHERE id = ?;', [mother]);
  // Zapadu treba razlicita nacija od Juga; koristi se nacija maticne drzave.
  await run('UPDATE simulation_states SET nationality_id = ? WHERE id = ?;', [spare.id, right]);
  await run('DELETE FROM simulation_city_population_nationalities WHERE city_id IN (SELECT id FROM simulation_cities WHERE simulation_id = ?);', [simulationId]);
  const [leftCity, rightCity] = (await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id;', [mother])).map((row) => Number(row.id));
  const wars = [];
  for (const [rebel, cityId, name] of [[left, leftCity, 'Jug'], [right, rightCity, 'Zapad']]) {
    const warId = await insertSimulationWar(simulationId, {
      name: `Ustanak ${name}`, sideAName: name, sideBName: 'Sever', sideAParticipantIds: [rebel], sideBParticipantIds: [mother]
    });
    await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [rebel, cityId]);
    await insertUprising(simulationId, { stateId: rebel, targetStateId: mother, nationalityId: null, warId, turnNumber: 0, cityIds: [cityId], cellCount: 1 });
    wars.push(warId);
  }
  return { simulationId, mother, left, right, leftCity, rightCity, wars, leftNation: await nationalityOf(left) };
}

test('jacina cilja prati udio izgubljenih gradova i ima gornju granicu', () => {
  assert.equal(resolveReclaimArmament({ cities: [], heldCount: 5 }), null);
  const part = resolveReclaimArmament({ cities: [{ cityId: 1, holderId: 9 }], heldCount: 9 });
  const all21 = resolveReclaimArmament({ cities: [{ cityId: 1, holderId: 9 }, { cityId: 2, holderId: 8 }], heldCount: 0 });
  assert.ok(part.budgetFactor > 1.2 && part.budgetFactor < all21.budgetFactor);
  assert.equal(all21.budgetFactor, 1.5);
  assert.equal(all21.desireFactor, 1.3);
  assert.deepEqual(all21.holderIds, [9, 8]);
});

test('udio vojske raste, ali u miru ne prelazi 80% i obavezno drugih kasa ostaje pokriveno', () => {
  const armament = resolveReclaimArmament({ cities: [{ cityId: 1, holderId: 9 }], heldCount: 0 });
  const plan = (input) => planStateBudget(input).shares;
  const before = plan(budgetInput());
  const after = plan(applyReclaimBudget({ enemies: new Set() }, budgetInput(), armament));
  assert.ok(after.military > before.military, `${before.military} -> ${after.military}`);
  // Bez ijedne civilne zelje prednost i dalje ne prelazi granicu zelje.
  const capped = applyReclaimBudget({ enemies: new Set() }, budgetInput(), armament);
  assert.equal(capped.proposals.military.desired, 4000 * RECLAIM_ARMAMENT.maxMilitarySharePercent / 100);
  const upkeep = { ...ZERO, education: 400 };
  assert.ok(plan(applyReclaimBudget({ enemies: new Set() }, budgetInput({ mandatoryNext: upkeep }), armament)).education >= 40);
  // U ratu vaze ratne zelje bez mirnodopske granice; bez cilja ulaz ostaje isti.
  assert.equal(applyReclaimBudget({ enemies: new Set([9]) }, budgetInput(), armament).proposals.military.desired, 9000);
  const input = budgetInput();
  assert.equal(applyReclaimBudget({ enemies: new Set() }, input, null), input);
  assert.equal(capReclaimDesire({ desired: 9000, mandatoryCycle: 3500, incomeCycle: 4000 }), 0);
});

test('zelja u miru, profil i cilj snage prate gradove koje drzi protivnik', () => {
  const base = { fill: 1000, cap: 1e6 };
  assert.equal(resolveMilitaryDesire({ ...base, reclaimFactor: 1.3 }).desired, 1300);
  assert.equal(resolveMilitaryDesire({ ...base, reclaimFactor: 9 }).desired, 1300);
  assert.equal(resolveMilitaryDesire({ ...base, atWar: true, reclaimFactor: 1.3 }).desired, 1350);
  const calm = { profile: 'militaristic', gmProfile: 'balanced', threatened: false, occupiedCities: 0, calmSince: 1, turnNumber: 50, worstNeighborRelation: 0 };
  const params = { calmTurns: 8, relationFloor: -50 };
  assert.equal(planStrategyProfile(calm, params).profile, 'balanced');
  assert.equal(planStrategyProfile({ ...calm, reclaimCities: 3 }, params).profile, null);
  const strength = new Map([[9, 1000], [8, 400]]);
  assert.equal(Math.round(resolveReclaimStrength([8, 9], strength, 900)), 1100);
  assert.equal(resolveReclaimStrength([8, 9], strength, 200), 300);
  assert.equal(resolveReclaimStrength([], strength, 200), 0);
});

test('maticna drzava ima cilj jacanja vojske dok ne vrati gradove', async () => {
  const { simulationId, mother, left, right, leftCity, rightCity, wars } = await createRebels();
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id IN (?, ?);", wars);
  const { reclaimArmament } = await loadStateGoalBias(simulationId, mother);
  assert.ok([leftCity, rightCity].every((id) => reclaimArmament.cityIds.includes(id)));
  assert.deepEqual([...reclaimArmament.holderIds].sort(), [left, right].sort());
  const goals = await presentStateGoalsForViewer(simulationId, mother, { canView: true });
  assert.ok(goals.some((goal) => goal.id === `armament-${mother}` && goal.label === RECLAIM_ARMAMENT.label));
  assert.deepEqual(goals.map((goal) => goal.priority), goals.map((_, index) => index + 1));
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [mother]);
  assert.equal((await loadStateGoalBias(simulationId, mother)).reclaimArmament, null);
  await run('UPDATE simulation_states SET is_confederation = 0 WHERE id = ?;', [mother]);
  // Ustanicke drzave ostaju bez ijednog grada.
  await run('UPDATE simulation_cities SET state_id = ? WHERE simulation_id = ?;', [mother, simulationId]);
  assert.equal((await loadStateGoalBias(simulationId, mother)).reclaimArmament, null);
});

test('preklapanje gradova suprotstavlja ustanicke drzave tek poslije zajednickog rata', async () => {
  const { simulationId, left, right, rightCity, wars, leftNation } = await createRebels();
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [wars[0]]);
  assert.deepEqual(await loadTerritorialDisputes(simulationId), [], 'bez preklapanja nema spora');
  await setShare(simulationId, rightCity, leftNation, 0.19);
  assert.deepEqual(await loadTerritorialDisputes(simulationId), [], 'ispod praga nema spora');
  await setShare(simulationId, rightCity, leftNation, 0.25);
  assert.deepEqual(await loadTerritorialDisputes(simulationId), [{ leftId: left, rightId: right, leftClaims: [rightCity], rightClaims: [] }]);
  await run("UPDATE simulation_wars SET status = 'active' WHERE id = ?;", [wars[0]]);
  assert.deepEqual(await loadTerritorialDisputes(simulationId), [], 'zajednicki neprijatelj odlaze spor');
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id IN (?, ?);", wars);
  const claimant = await loadStateGoalBias(simulationId, left);
  const holder = await loadStateGoalBias(simulationId, right);
  assert.ok(claimant.disputeStateIds.has(right) && claimant.captureCityIds.has(rightCity) && claimant.priorityCityIds.has(rightCity));
  assert.ok(holder.disputeStateIds.has(left) && !holder.captureCityIds.has(rightCity));
  const relation = async () => (await all(
    'SELECT value FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;', [simulationId, left, right]
  ))[0]?.value ?? 0;
  const before = await relation();
  assert.equal((await loadRelationForecaster(simulationId))(left, right, before).disputes, -2);
  await applyDiplomacyTurn(simulationId, { turnNumber: 1 });
  assert.ok((await relation()) < before);
});

test('pad odnosa ima granicu, a zajednicki neprijatelj ne ukljucuje medjusobni rat', () => {
  assert.equal(disputeRelationDelta(0), 0);
  assert.equal(disputeRelationDelta(1), -2);
  assert.equal(disputeRelationDelta(7), -4);
  const war = (A, B) => ({ sides: { A, B } });
  assert.equal(sharesActiveEnemy([war([1], [3]), war([2], [3])], 1, 2), true);
  assert.equal(sharesActiveEnemy([war([1], [2])], 1, 2), false);
});
