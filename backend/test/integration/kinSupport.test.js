import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveBirthShareInvestmentCost,
  resolveForeignBirthShareCost,
  resolveSponsoredUprisingCost,
  STATE_BUDGET
} from '../../../shared/economy/index.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// Pomoc sunarodnicima (REQ-SW-649, REQ-SW-650, REQ-SW-657 host, REQ-SW-706 kontrola, REQ-SW-707 prag 35%).
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');
const { foundExileGovernment, fundExileGovernment, launchSponsoredUprising } = await import('../../src/services/kinSupport/kinGovernmentService.js');
const { investForeignBirthShare } = await import('../../src/services/kinSupport/foreignBirthShareService.js');
const { getKinSupportRecord } = await import('../../src/services/kinSupport/kinSupportReadService.js');
const { investCityBirthShare } = await import('../../src/services/nationality/birthShareActionService.js');
const { getUprisingOptionsRecord } = await import('../../src/services/simulationUprisingService.js');
const { transferKinSponsorship } = await import('../../src/repositories/nationality/kinMovementRepository.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');

async function setup({ budget = 10000000 } = {}) {
  const id = await createEconomySimulation();
  const severId = await stateIdByName(id, 'Sever');
  const jugId = await stateIdByName(id, 'Jug');
  await setStateBudget([severId, jugId], budget);
  const cities = await all('SELECT id, name, population FROM simulation_cities WHERE state_id = ? ORDER BY id;', [severId]);
  const nation = await nationalityOf(jugId);
  return { id, severId, jugId, cities, nation, hostNation: await nationalityOf(severId) };
}

async function setShare({ id, nation, hostNation }, city, share) {
  await run('DELETE FROM simulation_city_population_nationalities WHERE city_id = ?;', [city.id]);
  const own = Math.floor(city.population * share);
  for (const [nationality, count] of [[nation, own], [hostNation, city.population - own]]) {
    if (count <= 0) continue;
    await run('INSERT INTO simulation_city_population_nationalities VALUES (?, ?, ?, ?);', [id, city.id, nationality, count]);
  }
}

const countStates = async (id) => (await all('SELECT COUNT(*) AS n FROM simulation_states WHERE simulation_id = ?;', [id]))[0].n;
const foreignPot = async (stateId) => (await loadPotBalances(stateId))[STATE_BUDGET.FOREIGN];

test('vlada u egzilu: ista nacija, vodi je AI, uplate iz spoljne kase i porez dijaspore iz jurisdikcije', async () => {
  const world = await setup();
  const { id, jugId, cities, nation } = world;
  await setShare(world, cities[0], 0.3);
  const player = await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player.lastID, jugId]);
  const before = await foreignPot(jugId);

  const { movementStateId } = await foundExileGovernment(id, jugId, { name: 'Slobodni Jug', amount: 50000, hostStateId: world.severId });
  const [state] = await all('SELECT * FROM simulation_states WHERE id = ?;', [movementStateId]);
  assert.equal(state.nationality_id, nation);
  // REQ-SW-706: podrazumijevano pokret vodi AI, igrac ostaje na sponzoru.
  assert.equal(state.player_id, null);
  assert.equal((await all('SELECT player_id FROM simulation_states WHERE id = ?;', [jugId]))[0].player_id, player.lastID);
  assert.equal(state.starting_budget, 50000);
  assert.ok(Math.abs(before - await foreignPot(jugId) - 50000) < 1);
  const pots = await loadPotBalances(movementStateId);
  assert.ok(Math.abs(Object.values(pots).reduce((sum, value) => sum + value, 0) - 50000) < 1);
  assert.equal((await getUprisingOptionsRecord(id, movementStateId)).isExile, true);
  assert.ok((await loadStateTurnIncomes(id)).incomes.get(movementStateId).diasporaIncome > 0);

  await fundExileGovernment(id, jugId, { movementStateId, amount: 7000 });
  assert.equal((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [movementStateId]))[0].starting_budget, 57000);
  // #272: jedna vlada u egzilu po drzavi dijaspore.
  await assert.rejects(foundExileGovernment(id, jugId, { name: 'Druga', amount: 50000, hostStateId: world.severId }), { code: 'movement_not_allowed' });
  await assert.rejects(fundExileGovernment(id, world.severId, { movementStateId, amount: 5 }), { code: 'movement_not_sponsored' });
});

test('osnivanje se odbija bez sunarodnika, sa premalo novca i sa zauzetim nazivom', async () => {
  const world = await setup();
  const host = { hostStateId: world.severId };
  // Bez sunarodnika Sever nije dozvoljena drzava dijaspore (REQ-SW-657).
  await assert.rejects(foundExileGovernment(world.id, world.jugId, { name: 'A', amount: 50000, ...host }), { code: 'host_state_invalid' });
  await assert.rejects(foundExileGovernment(world.id, world.jugId, { name: 'A', amount: 50000 }), { code: 'invalid_integer' });
  await setShare(world, world.cities[0], 0.2);
  await assert.rejects(foundExileGovernment(world.id, world.jugId, { name: 'A', amount: 10, ...host }), { code: 'invalid_amount' });
  await assert.rejects(foundExileGovernment(world.id, world.jugId, { name: 'sever', amount: 50000, ...host }), { code: 'state_name_taken' });
});

test('finansiran ustanak trazi preko 35%: 30% nije dovoljno, 40% jeste, a rat vodi nova vlada', async () => {
  const world = await setup();
  const { id, severId, jugId, cities } = world;
  await setShare(world, cities[0], 0.3);
  assert.deepEqual((await getKinSupportRecord(id, jugId)).targets, []);
  await setShare(world, cities[0], 0.4);
  const options = await getKinSupportRecord(id, jugId);
  assert.deepEqual(options.targets[0].cities.map((city) => city.id), [cities[0].id]);
  assert.equal(options.targets[0].cost, resolveSponsoredUprisingCost([cities[0]]));
  const before = await foreignPot(jugId);

  const result = await launchSponsoredUprising(id, jugId, { targetStateId: severId, name: 'Ustanici' });
  assert.ok(Math.abs(before - await foreignPot(jugId) - result.cost) < 1);
  const held = await all('SELECT id FROM simulation_cities WHERE state_id = ?;', [result.movementStateId]);
  assert.deepEqual(held.map((city) => city.id), [cities[0].id]);
  const sides = await all('SELECT state_id FROM simulation_war_participants WHERE war_id = ?;', [result.warId]);
  assert.deepEqual(sides.map((row) => row.state_id).sort(), [severId, result.movementStateId].sort());
  const map = await findSimulationMap(id);
  assert.equal(map.officials.includes(result.movementStateId), false);

  await executeSimulationNextTurn(id);
  assert.equal((await all('SELECT id FROM simulation_cities WHERE state_id = ?;', [result.movementStateId])).length, 1);
});

test('postojeca vlada u egzilu vodi finansiran ustanak; sopstveni ustanak ima isti prag 35%', async () => {
  const world = await setup();
  const { id, severId, jugId, cities } = world;
  await setShare(world, cities[0], 0.3);
  const { movementStateId } = await foundExileGovernment(id, jugId, { name: 'Postojeca', amount: 50000, hostStateId: severId });
  assert.equal((await getUprisingOptionsRecord(id, movementStateId)).canLaunch, false);
  await setShare(world, cities[0], 0.4);
  const own = await getUprisingOptionsRecord(id, movementStateId);
  assert.equal(own.canLaunch, true);
  assert.equal(own.jurisdiction.stateId, severId);
  const states = await countStates(id);
  const result = await launchSponsoredUprising(id, jugId, { targetStateId: severId, name: 'Ignorisano' });
  assert.equal(result.movementStateId, movementStateId);
  assert.equal(await countStates(id), states);
});

test('ustanak bez novca ne ostavlja ni drzavu ni rat', async () => {
  const world = await setup({ budget: 1000 });
  await setShare(world, world.cities[0], 0.9);
  const states = await countStates(world.id);
  await assert.rejects(launchSponsoredUprising(world.id, world.jugId, { targetStateId: world.severId, name: 'Bez novca' }));
  assert.equal(await countStates(world.id), states);
  assert.equal((await all('SELECT COUNT(*) AS n FROM simulation_wars WHERE simulation_id = ?;', [world.id]))[0].n, 0);
});

test('ustanak koji padne poslije uplate vraca i novac i novu drzavu', async () => {
  const world = await setup();
  await setShare(world, world.cities[0], 0.9);
  const before = await foreignPot(world.jugId);
  const states = await countStates(world.id);
  await run(`CREATE TRIGGER kin_test_fail BEFORE INSERT ON simulation_uprisings BEGIN SELECT RAISE(ABORT, 'test'); END;`);
  try {
    await assert.rejects(launchSponsoredUprising(world.id, world.jugId, { targetStateId: world.severId, name: 'Pad' }));
  } finally {
    await run('DROP TRIGGER kin_test_fail;');
  }
  assert.equal(await foreignPot(world.jugId), before);
  assert.equal(await countStates(world.id), states);
});

test('tudji grad kosta tacno 3x i dize naciju platioca, svoj grad se odbija; placa kasa Spoljne obaveze (#269)', async () => {
  const { id, severId, jugId, cities, nation } = await setup();
  const [city] = cities;
  const pot = async () => (await loadPotBalances(jugId))[STATE_BUDGET.FOREIGN];
  const before = await pot();
  const expected = 3 * resolveBirthShareInvestmentCost(0, city.population, 4);
  assert.equal(resolveForeignBirthShareCost(0, city.population, 4), expected);

  const result = await investForeignBirthShare(id, jugId, { cityId: city.id, points: 4 });
  assert.ok(Math.abs(result.percent - 4) < 1e-9);
  assert.ok(Math.abs(before - await pot() - expected) < 1);
  const [share] = await all('SELECT percent FROM simulation_city_birth_shares WHERE city_id = ? AND nationality_id = ?;', [city.id, nation]);
  assert.ok(Math.abs(share.percent - 4) < 1e-9);
  await assert.rejects(investForeignBirthShare(id, severId, { cityId: city.id, points: 4 }), { code: 'city_not_foreign' });
  await assert.rejects(investForeignBirthShare(id, jugId, { cityId: city.id, points: 0 }), { code: 'invalid_birth_share_points' });
  await setStateBudget(jugId, 0);
  await assert.rejects(investForeignBirthShare(id, jugId, { cityId: city.id, points: 4 }), { code: 'insufficient_budget' });
});

test('okupiran grad je domaci za okupatora (1x), a za zvanicnog vlasnika tudji (3x)', async () => {
  const { id, severId, jugId, cities } = await setup();
  const [row] = await all('SELECT map_cell FROM simulation_cities WHERE id = ?;', [cities[0].id]);
  const map = await findSimulationMap(id);
  map.holders[map.landCells.findIndex((cell) => Number(cell) === Number(row.map_cell))] = jugId;
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(id);
  await assert.rejects(investForeignBirthShare(id, jugId, { cityId: cities[0].id, points: 1 }), { code: 'city_not_foreign' });
  await investCityBirthShare(id, cities[0].id, { points: 10 });
  assert.ok((await investForeignBirthShare(id, severId, { cityId: cities[0].id, points: 1 })).percent > 0);
});

test('konfederaciji je grad clanice domaci', async () => {
  const { id, severId, jugId, cities } = await setup();
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [jugId]);
  await run(
    'INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);',
    [id, jugId, severId]
  );
  await assert.rejects(investForeignBirthShare(id, jugId, { cityId: cities[0].id, points: 1 }), { code: 'city_not_foreign' });
});

test('ujedinjenjem sponzora veza prelazi na domacina', async () => {
  const world = await setup();
  await setShare(world, world.cities[0], 0.3);
  const { movementStateId } = await foundExileGovernment(world.id, world.jugId, { name: 'Nasljedna', amount: 20000, hostStateId: world.severId });
  await transferKinSponsorship(world.id, world.severId, world.jugId);
  const [link] = await all('SELECT sponsor_state_id FROM simulation_kin_movements WHERE movement_state_id = ?;', [movementStateId]);
  assert.equal(link.sponsor_state_id, world.severId);
});

test('igrac moze preci na novu vladu u egzilu; tada njegova drzava prelazi na AI (REQ-SW-706)', async () => {
  const world = await setup();
  await setShare(world, world.cities[0], 0.3);
  const player = await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [world.id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player.lastID, world.jugId]);
  const result = await foundExileGovernment(world.id, world.jugId, { name: 'Moja vlada', amount: 20000, hostStateId: world.severId, control: 'player' });
  assert.equal(result.control, 'player');
  const owners = await all('SELECT id, player_id FROM simulation_states WHERE id IN (?, ?);', [world.jugId, result.movementStateId]);
  const ownerOf = new Map(owners.map((row) => [Number(row.id), row.player_id]));
  assert.equal(ownerOf.get(result.movementStateId), player.lastID);
  assert.equal(ownerOf.get(world.jugId), null);
  const premier = await all("SELECT COUNT(*) AS n FROM simulation_mandates WHERE state_id = ? AND enabled = 1 AND option_key LIKE 'premier.%';", [world.jugId]);
  assert.ok(premier[0].n > 0, 'sponzor dobija Full AI');
});
