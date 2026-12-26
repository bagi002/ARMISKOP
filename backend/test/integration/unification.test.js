import assert from 'node:assert/strict';
import test from 'node:test';
import {
  UNIFICATION_MIN_RELATION,
  decideUnificationOffer,
  resolveUnificationBlocker,
  resolveUnificationPlayerControl
} from '../../../shared/diplomacy/index.js';
import { all, createWorld, pendingId, run, setRelationValue } from '../helpers/unificationTestHarness.js';

// Uslovi i ishod ujedinjenja (REQ-SW-643).
const { answerUnificationOffer, createUnificationOffer } = await import('../../src/services/diplomacy/unificationService.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { findSimulationById } = await import('../../src/repositories/simulationRepository.js');
const { findSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { getStateRelationsRecord } = await import('../../src/services/diplomacy/diplomacyReadService.js');
const { executeSimulationNextTurnRecord } = await import('../../src/services/simulationNextTurnService.js');
const { getSimulationStatisticsRecord } = await import('../../src/services/simulationStatisticsService.js');
const { getChronicleEdition } = await import('../../src/services/chronicle/simulationChronicleService.js');
const { saveArmyShares, listArmyShares } = await import('../../src/repositories/armyBudget/armyBudgetPotRepository.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');

const party = (id, extra = {}) => ({ id, nationalityId: 5, territoryKm2: 100, ...extra });

test('svaki uslov ima svoj razlog zabrane', () => {
  const check = (host = {}, absorbed = {}, extra = {}) => resolveUnificationBlocker({
    host: party(1, host), absorbed: party(2, absorbed), relation: UNIFICATION_MIN_RELATION, atWar: false, ...extra
  });
  assert.equal(check(), null);
  assert.match(check({}, { nationalityId: 6 }), /istu titularnu/);
  assert.match(check({}, {}, { relation: 59 }), /\+60/);
  assert.match(check({}, {}, { atWar: true }), /ratuju/);
  assert.match(check({}, { confederationId: 9 }), /nezavisnost prije ujedinjenja/);
  assert.match(check({ isConfederation: true }), /Konfederacija/);
  assert.match(check({}, { inWar: true }), /ratove/);
  assert.match(check({ territoryKm2: 0 }), /teritoriju/);
  assert.equal(check({ inWar: true }), null);
});

test('igrac pripajane preuzima AI domacina (REQ-SW-695)', () => {
  assert.deepEqual(resolveUnificationPlayerControl({ hostPlayerId: null, absorbedPlayerId: 7 }), {
    hostPlayerId: 7, clearHostAi: true, reason: 'player_joins_ai_host'
  });
  assert.deepEqual(resolveUnificationPlayerControl({ hostPlayerId: 3, absorbedPlayerId: 7 }), {
    hostPlayerId: 3, clearHostAi: false, reason: 'host_player_keeps'
  });
  assert.deepEqual(resolveUnificationPlayerControl({ hostPlayerId: 7, absorbedPlayerId: 7 }), {
    hostPlayerId: 7, clearHostAi: true, reason: 'same_player'
  });
  assert.deepEqual(resolveUnificationPlayerControl({ hostPlayerId: null, absorbedPlayerId: null }), {
    hostPlayerId: null, clearHostAi: false, reason: 'both_ai'
  });
});

test('AI pristaje samo domacinu koji nije slabiji', () => {
  const decide = (hostPoints, ownPoints, blocker = null) => decideUnificationOffer({ blocker, hostPoints, ownPoints, hostTerritory: 2, ownTerritory: 1 }).accept;
  assert.equal(decide(100, 50), true);
  assert.equal(decide(40, 50), false);
  assert.equal(decide(0, 0), true);
  assert.equal(decide(100, 1, 'razlog'), false);
});

test('servis odbija drugu naciju, clanicu, slab odnos, rat i promjenu uslova prije prihvatanja', async () => {
  const { simulationId, id } = await createWorld();
  await setRelationValue(simulationId, id.A, id.C, 90, 0);
  await setRelationValue(simulationId, id.A, id.M, 90, 0);
  const offer = (toStateId) => createUnificationOffer(simulationId, { fromStateId: id.A, toStateId });
  await assert.rejects(offer(id.C), /istu titularnu/);
  await assert.rejects(offer(id.M), /nezavisnost prije ujedinjenja/);
  await setRelationValue(simulationId, id.A, id.B, 20, 0);
  await assert.rejects(offer(id.B), /\+60/);
  await setRelationValue(simulationId, id.A, id.B, 70, 0);
  await offer(id.B);
  await assert.rejects(offer(id.B), { code: 'unification_pending' });
  await setRelationValue(simulationId, id.A, id.B, 10, 0);
  await assert.rejects(answerUnificationOffer(simulationId, await pendingId(simulationId), 'accept'), /\+60/);
  assert.equal((await findSimulationById(simulationId)).states.some((state) => state.id === id.B), true);
});

test('prihvatanje spaja sve u domacina, a nacije i sheme ostaju', async () => {
  const { simulationId, id } = await createWorld();
  await createSimulationArmyRecord(simulationId, { name: 'Vojska A', stateId: id.A });
  await createSimulationArmyRecord(simulationId, { name: 'Vojska B', stateId: id.B });
  const armies = await all('SELECT id, state_id FROM simulation_armies WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  await saveArmyShares(id.A, [{ armyId: armies[0].id, percent: 100 }]);
  await saveArmyShares(id.B, [{ armyId: armies[1].id, percent: 100 }]);
  await insertTreaty(simulationId, { kind: 'trade', stateAId: id.B, stateBId: id.C, terms: { durationTurns: 20 }, startTurn: 0, endTurn: 20 });
  await insertTreaty(simulationId, { kind: 'alliance', stateAId: id.A, stateBId: id.B, terms: {}, startTurn: 0, endTurn: null });
  await run(
    `INSERT INTO simulation_state_budget_transfers
       (simulation_id, from_state_id, to_state_id, transfer_mode, principal_amount, installment_count, installment_amount, remaining_amount, status)
     VALUES (?, ?, ?, 'credit', 5000, 5, 1000, 5000, 'active'), (?, ?, ?, 'credit', 700, 7, 100, 700, 'active');`,
    [simulationId, id.C, id.B, simulationId, id.A, id.B]
  );
  const snapshot = async () => ({
    living: await all('SELECT city_id, nationality_id, population FROM simulation_city_population_nationalities WHERE simulation_id = ? ORDER BY 1, 2;', [simulationId]),
    births: await all('SELECT city_id, nationality_id, percent FROM simulation_city_birth_shares WHERE simulation_id = ? ORDER BY 1, 2;', [simulationId])
  });
  const totals = async () => (await all('SELECT SUM(starting_budget) AS money, SUM(territories) AS km2 FROM simulation_states WHERE id IN (?, ?);', [id.A, id.B]))[0];
  const before = await snapshot();
  const totalBefore = await totals();

  await createUnificationOffer(simulationId, { fromStateId: id.A, toStateId: id.B });
  await answerUnificationOffer(simulationId, await pendingId(simulationId), 'accept');

  assert.deepEqual(await snapshot(), before);
  const world = await findSimulationById(simulationId);
  assert.equal(world.states.some((state) => state.id === id.B), false);
  const host = world.states.find((state) => state.id === id.A);
  assert.equal(host.territoryKm2, totalBefore.km2);
  assert.ok(Math.abs(host.startingBudgetEur - totalBefore.money) < 1);
  assert.ok(Math.abs(Object.values(await loadPotBalances(id.A)).reduce((sum, value) => sum + value, 0) - host.startingBudgetEur) < 1);

  const map = await findSimulationMap(simulationId);
  assert.equal([...map.holders, ...map.officials].includes(id.B), false);
  assert.equal((await all('SELECT id FROM simulation_cities WHERE state_id = ?;', [id.B])).length, 0);
  assert.equal((await all('SELECT id FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [id.A])).length, 1);
  assert.equal((await all('SELECT id FROM simulation_armies WHERE state_id = ?;', [id.A])).length, 2);
  const shares = await listArmyShares(id.A);
  assert.equal(shares.length, 2);
  assert.ok(shares.reduce((sum, entry) => sum + entry.percent, 0) <= 100);

  const treaties = await all("SELECT kind, state_a_id, state_b_id FROM simulation_treaties WHERE simulation_id = ? AND status = 'active';", [simulationId]);
  assert.deepEqual(treaties.map((row) => row.kind), ['trade']);
  assert.deepEqual([treaties[0].state_a_id, treaties[0].state_b_id].sort(), [id.A, id.C].sort());
  const credits = await all("SELECT from_state_id, to_state_id FROM simulation_state_budget_transfers WHERE simulation_id = ? AND status = 'active';", [simulationId]);
  assert.deepEqual(credits, [{ from_state_id: id.C, to_state_id: id.A }]);

  const relations = await getStateRelationsRecord(simulationId, id.A);
  assert.equal(relations.states.some((state) => state.id === id.B), false);
  assert.deepEqual(relations.formerStates, [{ id: id.B, name: 'B' }]);
  assert.ok(relations.events.some((event) => event.kind === 'unification'));
});

test('potez poslije spajanja: istorija ostaje, hronika javlja ujedinjenje, a ne egzil', async () => {
  const { simulationId, id } = await createWorld();
  await executeSimulationNextTurnRecord(simulationId, {});
  await setRelationValue(simulationId, id.A, id.B, 80, 1);
  await createUnificationOffer(simulationId, { fromStateId: id.A, toStateId: id.B });
  await answerUnificationOffer(simulationId, await pendingId(simulationId), 'accept');
  await executeSimulationNextTurnRecord(simulationId, {});

  const events = (await all('SELECT type FROM simulation_chronicle_events WHERE simulation_id = ? AND turn_number = 2;', [simulationId])).map((row) => row.type);
  assert.ok(events.includes('state_unification'));
  assert.equal(events.includes('government_exile'), false);
  assert.match(JSON.stringify(await getChronicleEdition(simulationId, 2)), /Ujedin|jedna drzava/i);
  const statistics = await getSimulationStatisticsRecord(simulationId);
  assert.deepEqual(statistics.states.find((state) => state.id === id.B).series.map((point) => point.turnNumber), [0]);
  assert.deepEqual(statistics.states.find((state) => state.id === id.A).series.map((point) => point.turnNumber), [0, 1]);
});
