import assert from 'node:assert/strict';
import test from 'node:test';
import { STATE_BUDGET } from '../../../shared/economy/index.js';
import { decideKinRequest } from '../../../shared/government/index.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// Zahtjevi maticne drzave stvorenoj drzavi (REQ-SW-912..914, Issue #397).
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');
const { foundExileGovernment } = await import('../../src/services/kinSupport/kinGovernmentService.js');
const { sendKinRequest } = await import('../../src/services/kinSupport/kinRequestService.js');
const { getKinSupportRecord } = await import('../../src/services/kinSupport/kinSupportReadService.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { listRelationRows } = await import('../../src/repositories/diplomacy/relationRepository.js');

async function setup() {
  const id = await createEconomySimulation();
  const severId = await stateIdByName(id, 'Sever');
  const jugId = await stateIdByName(id, 'Jug');
  await setStateBudget([severId, jugId], 10000000);
  const [city] = await all('SELECT id, population FROM simulation_cities WHERE state_id = ? ORDER BY id LIMIT 1;', [severId]);
  const nation = await nationalityOf(jugId);
  await run('DELETE FROM simulation_city_population_nationalities WHERE city_id = ?;', [city.id]);
  const own = Math.floor(city.population * 0.9);
  await run('INSERT INTO simulation_city_population_nationalities VALUES (?, ?, ?, ?);', [id, city.id, nation, own]);
  await run('INSERT INTO simulation_city_population_nationalities VALUES (?, ?, ?, ?);', [id, city.id, await nationalityOf(severId), city.population - own]);
  const { movementStateId } = await foundExileGovernment(id, jugId, { name: 'Slobodni Jug', amount: 200000, hostStateId: severId });
  return { id, severId, jugId, movementStateId };
}

async function setPoints(id, points) {
  for (const [stateId, value] of points) {
    await run(
      'INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, army_points) VALUES (?, ?, 0, 1990, 1, ?);',
      [id, stateId, value]
    );
  }
}

const relation = async (id, left, right) => (await listRelationRows(id))
  .find((row) => row.stateAId === Math.min(left, right) && row.stateBId === Math.max(left, right))?.value ?? 0;

test('model odluke: lojalnost i zavisnost nose jeftine zahtjeve, slaba drzava odbija ustanak, zamor obara ocjenu', () => {
  assert.equal(decideKinRequest('alliance', { relation: 0, isExile: true }).accepted, true);
  assert.equal(decideKinRequest('uprising', { relation: 0, isExile: true, ownPoints: 0, enemyPoints: 100 }).accepted, false);
  assert.equal(decideKinRequest('uprising', { relation: 0, isExile: true, ownPoints: 60, enemyPoints: 100 }).accepted, true);
  assert.equal(decideKinRequest('uprising', { relation: 80, isExile: true, ownPoints: 5, enemyPoints: 100 }).accepted, true);
  assert.equal(decideKinRequest('stance_friendly', { relation: 50, atWarWithThird: true }).accepted, false);
  assert.equal(decideKinRequest('military', { relation: 0, isExile: true, civilBalance: 1, recentRequests: 6 }).accepted, false);
});

test('vojska: prihvacen zahtjev prebacuje civilni novac u vojsku, ide u istoriju, a isti zahtjev u potezu se odbija', async () => {
  const { id, jugId, movementStateId } = await setup();
  const before = await loadPotBalances(movementStateId);
  const result = await sendKinRequest(id, jugId, { movementStateId, kind: 'military' });
  assert.equal(result.accepted, true);
  const after = await loadPotBalances(movementStateId);
  assert.ok(after[STATE_BUDGET.MILITARY] > before[STATE_BUDGET.MILITARY]);
  assert.ok(after[STATE_BUDGET.EDUCATION] < before[STATE_BUDGET.EDUCATION] || before[STATE_BUDGET.EDUCATION] === 0);
  const events = await all("SELECT kind, state_a_id, state_b_id FROM simulation_relation_events WHERE simulation_id = ? AND kind LIKE 'kin_request%';", [id]);
  assert.deepEqual(events.map((row) => [row.kind, row.state_a_id, row.state_b_id]), [['kin_request_accepted', movementStateId, jugId]]);
  await assert.rejects(sendKinRequest(id, jugId, { movementStateId, kind: 'military' }), { code: 'kin_request_repeated' });
  const record = await getKinSupportRecord(id, jugId);
  assert.equal(record.requests.movements[0].movementStateId, movementStateId);
  assert.equal(record.requests.history.length, 1);
});

test('ustanak: preslaba drzava odbija i odnos pada; jaka dize ustanak bez placanja sponzora', async () => {
  const { id, jugId, severId, movementStateId } = await setup();
  await setPoints(id, [[movementStateId, 0], [severId, 1000]]);
  const relationBefore = await relation(id, jugId, movementStateId);
  const refused = await sendKinRequest(id, jugId, { movementStateId, kind: 'uprising', targetStateId: severId });
  assert.equal(refused.accepted, false);
  assert.equal(await relation(id, jugId, movementStateId), relationBefore - 4);
  assert.equal((await all("SELECT COUNT(*) AS n FROM simulation_wars WHERE simulation_id = ?;", [id]))[0].n, 0);

  await run('UPDATE simulation_state_turn_stats SET army_points = 900 WHERE state_id = ?;', [movementStateId]);
  await run('UPDATE simulation_kin_requests SET turn_number = -10 WHERE simulation_id = ?;', [id]);
  const sponsorPot = (await loadPotBalances(jugId))[STATE_BUDGET.FOREIGN];
  const accepted = await sendKinRequest(id, jugId, { movementStateId, kind: 'uprising', targetStateId: severId });
  assert.equal(accepted.accepted, true);
  assert.ok(accepted.warId > 0);
  assert.ok(Math.abs((await loadPotBalances(jugId))[STATE_BUDGET.FOREIGN] - sponsorPot) < 1);
});

test('spoljna politika: stav prema trecoj drzavi mijenja njen odnos, savez stize kao ponuda maticnoj drzavi', async () => {
  const { id, jugId, severId, movementStateId } = await setup();
  const stance = await sendKinRequest(id, jugId, { movementStateId, kind: 'stance_hostile', targetStateId: severId });
  assert.equal(stance.accepted, true);
  assert.ok(await relation(id, movementStateId, severId) <= -15);
  await assert.rejects(sendKinRequest(id, jugId, { movementStateId, kind: 'stance_friendly', targetStateId: jugId }), { code: 'kin_request_target_invalid' });

  const alliance = await sendKinRequest(id, jugId, { movementStateId, kind: 'alliance' });
  assert.equal(alliance.accepted, true);
  const [offer] = await all("SELECT from_state_id, to_state_id, status FROM simulation_treaty_offers WHERE id = ?;", [alliance.offerId]);
  assert.deepEqual([offer.from_state_id, offer.to_state_id, offer.status], [movementStateId, jugId, 'pending']);
  await assert.rejects(sendKinRequest(id, jugId, { movementStateId, kind: 'join_war', warId: 999 }), { code: 'kin_request_war_invalid' });
});

test('savez se ne trazi od stvorene drzave koja je clanica nase konfederacije (REQ-SW-1540)', async () => {
  const { id, jugId, movementStateId } = await setup();
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [jugId]);
  await run(
    'INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);',
    [id, jugId, movementStateId]
  );
  await assert.rejects(sendKinRequest(id, jugId, { movementStateId, kind: 'alliance' }), (error) => (
    error.code === 'kin_request_impossible' && /prava i obaveze/.test(error.message)
  ));
  const [count] = await all('SELECT COUNT(*) AS n FROM simulation_kin_requests WHERE simulation_id = ?;', [id]);
  assert.equal(Number(count.n), 0, 'neizvodljiv zahtjev se ne broji');
});

test('drzavu koju vodi drugi igrac maticna drzava ne usmjerava, a tudja drzava ne salje zahtjeve', async () => {
  const { id, jugId, severId, movementStateId } = await setup();
  await assert.rejects(sendKinRequest(id, severId, { movementStateId, kind: 'military' }));
  const player = await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Drugi', 1);", [id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player.lastID, movementStateId]);
  await assert.rejects(sendKinRequest(id, jugId, { movementStateId, kind: 'military' }), { code: 'movement_player_led' });
});

test('rat: stvorena drzava ulazi u rat maticne drzave na njenoj strani', async () => {
  const { id, jugId, severId, movementStateId } = await setup();
  const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
  const warId = await insertSimulationWar(id, {
    name: 'Jug - Sever', sideAName: 'Jug', sideBName: 'Sever', sideAParticipantIds: [jugId], sideBParticipantIds: [severId],
    joinDefendingConfederations: false
  });
  await setPoints(id, [[movementStateId, 800], [severId, 1000]]);
  const result = await sendKinRequest(id, jugId, { movementStateId, kind: 'join_war', warId });
  assert.equal(result.accepted, true);
  const [row] = await all("SELECT side FROM simulation_war_participants WHERE war_id = ? AND state_id = ? AND status = 'active';", [warId, movementStateId]);
  assert.equal(row.side, 'A');
});
