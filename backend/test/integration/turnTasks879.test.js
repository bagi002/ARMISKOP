import assert from 'node:assert/strict';
import test from 'node:test';
import { countWaitingTasks, isIdlePot, isTaskHidden, mergeSameTasks, sortTasks } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// REQ-SW-1401 (Issue #879): jedan spisak "Za ovaj potez" sa stavkama iz svih izvora i istim rokovima kao obracun.
const { executeSimulationNextTurnRecord } = await import('../../src/services/simulationNextTurnService.js');
const { getCommandSummary } = await import('../../src/services/multiplayer/commandSummaryService.js');
const { SOURCES, buildTurnTasks } = await import('../../src/services/turnTasks/turnTaskService.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { insertNegotiation } = await import('../../src/repositories/simulationProcurementNegotiationRepository.js');
const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { saveMinistryDirective } = await import('../../src/repositories/simulationMinistryDirectiveRepository.js');
const { default: app } = await import('../../src/app.js');

async function createGame() {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad', 'Betagrad'], s1: ['Gamagrad'] });
  const players = [];
  for (const [seat, name] of ['Ana', 'Boris'].entries()) {
    const { lastID } = await run('INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, ?, ?, ?);', [simulationId, name, `#44668${seat}`, seat]);
    players.push(Number(lastID));
  }
  const north = await stateIdByName(simulationId, 'Sever');
  const south = await stateIdByName(simulationId, 'Jug');
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [players[0], north]);
  await setStateBudget(north, 500000);
  await setStateBudget(south, 1000);
  return { simulationId, north, south, ana: players[0], boris: players[1] };
}

const addDecision = (game, stateId, { kind = 'test_kind', summary = 'Test odluka', expires = 9 } = {}) => run(
  `INSERT INTO simulation_pending_decisions (simulation_id, state_id, post, option_key, kind, summary, created_turn, expires_turn)
   VALUES (?, ?, 'premier', 'test', ?, ?, 0, ?);`, [game.simulationId, stateId, kind, summary, expires]);
const addOffer = (game, deadline, kind = 'non_aggression') => run(
  `INSERT INTO simulation_treaty_offers (simulation_id, kind, from_state_id, to_state_id, terms_json, created_turn, deadline_turn)
   VALUES (?, ?, ?, ?, '{}', 0, ?);`, [game.simulationId, kind, game.south, game.north, deadline]);
const addEngineer = (game, stateId, name) => insertEngineer(game.simulationId, {
  firstName: name, lastName: 'Test', skill: 'development', level: 1, xp: 0, homeStateId: stateId, workStateId: stateId,
  universityId: null, universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0, perkKey: 'industrialist'
});
const tasksOf = async (game, playerId = game.ana) => (await getCommandSummary(game.simulationId, playerId)).tasks;
const bySource = (tasks, source) => tasks.items.filter((item) => item.source === source);

test('odluke i diplomatske ponude: "Ističe sada" je tačno ono što propada na kraju poteza', async () => {
  const game = await createGame();
  await addDecision(game, game.north, { summary: 'Hitna', expires: 0, kind: 'a' });
  await addDecision(game, game.north, { summary: 'Mirna', expires: 1, kind: 'b' });
  const urgent = await addOffer(game, 1);
  const calm = await addOffer(game, 2, 'trade');
  const tasks = await tasksOf(game);
  assert.deepEqual(tasks.failedSources, []);
  assert.deepEqual(bySource(tasks, 'decision').map((item) => [item.title, item.urgency]), [['Hitna', 'now'], ['Mirna', 'waiting']]);
  assert.deepEqual(bySource(tasks, 'offer').map((item) => [item.target.id, item.urgency]), [[urgent.lastID, 'now'], [calm.lastID, 'waiting']]);

  await executeSimulationNextTurnRecord(game.simulationId, { expectedTurnNumber: 0, battleRounds: [] });
  const decisions = await all("SELECT summary FROM simulation_pending_decisions WHERE simulation_id = ? AND status = 'pending' AND option_key = 'test';", [game.simulationId]);
  assert.deepEqual(decisions.map((row) => row.summary), ['Mirna']);
  const offers = await all("SELECT id, status FROM simulation_treaty_offers WHERE id IN (?, ?) ORDER BY id;", [urgent.lastID, calm.lastID]);
  assert.deepEqual(offers.map((row) => row.status === 'pending'), [false, true]);
  const after = await tasksOf(game);
  assert.equal(bySource(after, 'decision').find((item) => item.title === 'Mirna').urgency, 'now', 'u sljedećem potezu i ona ističe');
});

test('ponuda nabavke vodi na svoj pregovor, a ponuda sa tendera se ne ponavlja', async () => {
  const game = await createGame();
  await ensureSimulationCompanies(game.simulationId);
  const [product] = await all('SELECT id, company_id FROM simulation_company_products WHERE simulation_id = ? LIMIT 1;', [game.simulationId]);
  const add = (origin, expiresTurn, stateId = game.north) => insertNegotiation({
    simulationId: game.simulationId, companyId: product.company_id, productId: product.id, stateId, quantity: 4, status: 'offered', origin,
    variants: [{ key: 'a', quantity: 4, totalValue: 900 }, { key: 'b', quantity: 4, totalValue: 700 }], createdTurn: 0, expiresTurn
  });
  const urgent = await add('gm', 0);
  const calm = await add('company', 1);
  await add('tender', 0);
  await add('gm', 0, game.south);
  const items = bySource(await tasksOf(game), 'negotiation');
  assert.deepEqual(items.map((item) => [item.target.id, item.urgency, item.stateId]), [[urgent, 'now', game.north], [calm, 'waiting', game.north]]);
  assert.match(items[0].detail, /^od 700 EUR/);
  await run("UPDATE simulation_procurement_negotiations SET status = 'cancelled' WHERE id = ?;", [urgent]);
  assert.deepEqual(bySource(await tasksOf(game), 'negotiation').map((item) => item.target.id), [calm], 'riješena stavka nestaje');
});

test('prazna vlada se traži samo kad postoji slobodan kandidat, a slobodni inženjeri su savjet', async () => {
  const game = await createGame();
  await run('DELETE FROM simulation_government_posts WHERE simulation_id = ?;', [game.simulationId]);
  await run('DELETE FROM simulation_engineers WHERE simulation_id = ?;', [game.simulationId]);
  assert.deepEqual(bySource(await tasksOf(game), 'government'), []);
  for (let index = 0; index < 5; index += 1) await addEngineer(game, game.north, `Inženjer ${index}`);
  const tasks = await tasksOf(game);
  const [government] = bySource(tasks, 'government');
  assert.deepEqual([government.title, government.urgency, government.target], ['Vlada nema premijera ni ministara', 'waiting', { type: 'government', id: game.north }]);
  const [engineers] = bySource(tasks, 'engineers');
  assert.deepEqual([engineers.title, engineers.urgency, engineers.severity], ['5 inženjera bez posla', 'better', 5]);
});

test('kase: novac koji stoji je savjet, a kasa koja ide u minus čeka odluku', async () => {
  const game = await createGame();
  const tasks = await tasksOf(game);
  const [idle] = bySource(tasks, 'idle_money');
  assert.deepEqual([idle.urgency, idle.target.type, idle.target.id], ['better', 'budgets', game.north]);
  assert.ok(idle.severity > 0 && idle.severity <= 500000);
  assert.deepEqual(bySource(tasks, 'pot_deficit'), []);
  await run("UPDATE simulation_state_budget_pots SET balance = -900000 WHERE state_id = ? AND category = 'military';", [game.north]);
  const [deficit] = bySource(await tasksOf(game), 'pot_deficit');
  assert.match(deficit.title, /^Kasi Vojska nedostaje [\d.]+ EUR$/);
  assert.deepEqual([deficit.urgency, deficit.target], ['waiting', { type: 'budgets', id: game.north, pot: 'military' }]);
  assert.equal(isIdlePot({ balance: 501, turnCost: 100, expectedIncome: 100 }), true);
  assert.equal(isIdlePot({ balance: 500, turnCost: 100, expectedIncome: 100 }), false, 'tačno pet poteza troškova nije višak');
  assert.equal(isIdlePot({ balance: 40, turnCost: 0, expectedIncome: 100 }), false, 'sitan ostatak nije višak');
});

test('visoka nezaposlenost je savjet koji vodi na fabrike te države', async () => {
  const game = await createGame();
  await run('DELETE FROM simulation_factories WHERE simulation_id = ?;', [game.simulationId]);
  const [item] = bySource(await tasksOf(game), 'unemployment');
  assert.deepEqual([item.title, item.urgency, item.severity, item.target], ['Bez posla je 100% radne snage', 'better', 100, { type: 'factories', id: game.north }]);
});

// REQ-SW-1516 (Issue #1154): kasa Industrija bez udjela ne prolazi ćutke.
test('fabrike koje gube nivo jer kasa Industrija nema novca čekaju odluku', async () => {
  const game = await createGame();
  await run(`INSERT INTO simulation_factories (simulation_id, city_id, name, level, xp, built_turn)
    SELECT simulation_id, id, 'Fabrika ' || name, 3, 301, 0 FROM simulation_cities WHERE simulation_id = ? AND state_id = ? ORDER BY id LIMIT 2;`, [game.simulationId, game.north]);
  const setShares = async (industry) => {
    await run("UPDATE simulation_state_budget_pots SET balance = 0 WHERE state_id = ? AND category = 'industry';", [game.north]);
    for (const [category, percent] of [['military', 100 - industry], ['education', 0], ['industry', industry], ['infrastructure', 0], ['foreign', 0]]) {
      await run('INSERT INTO simulation_state_budget_shares (state_id, category, percent) VALUES (?, ?, ?) ON CONFLICT(state_id, category) DO UPDATE SET percent = excluded.percent;', [game.north, category, percent]);
    }
  };
  const mandate = (enabled) => saveMinistryDirective({ simulationId: game.simulationId, stateId: game.north, ministry: 'industry', directive: { enabled }, turnNumber: 0 });
  await setShares(0);
  await mandate(false);
  assert.deepEqual(bySource(await tasksOf(game), 'factory_keep'), [], 'bez mandata igrač sam ulaže u fabrike');
  await mandate(true);
  const tasks = await tasksOf(game);
  assert.deepEqual(tasks.failedSources, []);
  const [item] = bySource(tasks, 'factory_keep');
  assert.match(item.title, /^2 fabrike gube nivo: kasa Industrija nema novca$/);
  assert.match(item.detail, /^Za čuvanje fali [\d.]+ EUR · ugroženo radnih mjesta: [\d.]+$/);
  assert.deepEqual([item.urgency, item.target], ['waiting', { type: 'budgets', id: game.north, pot: 'industry' }]);
  await setShares(100);
  assert.deepEqual(bySource(await tasksOf(game), 'factory_keep'), [], 'priliv pokriva čuvanje nivoa');
});

test('manjak opreme broji ono što jedinicama zaista fali i vodi na narudžbu te vojske', async () => {
  const game = await createGame();
  await createSimulationArmyRecord(game.simulationId, { name: 'JNA', stateId: game.north });
  const [army] = await all('SELECT id FROM simulation_armies WHERE state_id = ?;', [game.north]);
  assert.deepEqual(bySource(await tasksOf(game), 'shortage'), [], 'vojska bez jedinica nema manjak');
  await createSimulationArmyGroupRecord(game.simulationId, army.id, { parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel: 100 });
  const [shortage] = bySource(await tasksOf(game), 'shortage');
  assert.match(shortage.title, /^JNA: fali \d+ puš/);
  assert.deepEqual([shortage.urgency, shortage.target], ['waiting', { type: 'shortage', id: Number(army.id), category: 'small_arms' }]);
});

test('glasanje u UN-u čeka dok moja članica ne glasa', async () => {
  const game = await createGame();
  const { lastID } = await run(
    `INSERT INTO simulation_un_resolutions (simulation_id, resolution_number, title, description, proposer_state_id, status, target_scope, created_year, created_month)
     VALUES (?, 7, 'Primirje', 'opis', ?, 'pending', 'global', 2030, 1);`, [game.simulationId, game.south]);
  assert.deepEqual(bySource(await tasksOf(game), 'un_vote'), [], 'država izvan UN-a ne glasa');
  await run('INSERT INTO simulation_un_memberships (simulation_id, state_id) VALUES (?, ?);', [game.simulationId, game.north]);
  assert.deepEqual(bySource(await tasksOf(game), 'un_vote').map((item) => [item.title, item.target.id]), [['#7 · Primirje', lastID]]);
  await run("INSERT INTO simulation_un_resolution_votes (simulation_id, resolution_id, voter_state_id, vote) VALUES (?, ?, ?, 'no');", [game.simulationId, lastID, game.north]);
  assert.deepEqual(bySource(await tasksOf(game), 'un_vote'), []);
});

test('igrač vidi samo svoje stavke, a tuđe sjedište server odbija', async (t) => {
  const game = await createGame();
  await addDecision(game, game.south, { summary: 'Tuđa odluka', expires: 0 });
  assert.deepEqual(bySource(await tasksOf(game), 'decision'), []);
  assert.deepEqual((await tasksOf(game, game.boris)).items, [], 'igrač bez države nema stavki');
  await run("UPDATE simulations SET mode = 'multiplayer' WHERE id = ?;", [game.simulationId]);
  const server = app.listen(0);
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/api/simulations/${game.simulationId}/multiplayer/command-summary`;
  const own = await fetch(url, { headers: { 'X-Player-Id': String(game.ana) } });
  assert.ok((await own.json()).data.tasks.items.every((item) => item.stateId === null || item.stateId === game.north));
  assert.notEqual((await fetch(url, { headers: { 'X-Player-Id': '999999' } })).status, 200);
});

test('izvor koji ne uspije ne obara ostale i navodi se po imenu', async (t) => {
  const game = await createGame();
  t.mock.method(console, 'error', () => {});
  const context = { playerId: game.ana, states: [{ id: game.north, name: 'Sever' }], decisions: [], incomingMail: [], proposals: [{ id: 3, summary: 'Transfer', proposerPlayerId: game.boris }] };
  const broken = SOURCES.map((source) => (source.label === 'kase' ? { ...source, build: async () => { throw new Error('nema kase'); } } : source));
  const tasks = await buildTurnTasks(game.simulationId, context, broken);
  assert.deepEqual(tasks.failedSources, ['kase']);
  const [proposal] = bySource(tasks, 'proposal');
  assert.deepEqual([proposal.title, proposal.detail, proposal.urgency], ['Transfer', 'predlaže Boris', 'waiting']);
});

test('redoslijed je hitnost, pa rok, pa izvor; iste stavke su jedan red sa brojem', () => {
  const item = (key, source, urgency, deadlineTurn = null, extra = {}) => ({ key, source, urgency, deadlineTurn, title: key, ...extra });
  const sorted = sortTasks([
    item('novac', 'idle_money', 'better'), item('vlada', 'government', 'waiting'), item('kasnije', 'decision', 'waiting', 9),
    item('ranije', 'offer', 'waiting', 7), item('odluka', 'decision', 'now', 5), item('ponuda', 'negotiation', 'now', 5)
  ]);
  assert.deepEqual(sorted.map(({ key }) => key), ['ponuda', 'odluka', 'ranije', 'kasnije', 'vlada', 'novac']);
  const same = { groupKey: 'g', groupTitle: 'Porez' };
  const merged = mergeSameTasks([item('a', 'decision', 'now', 5, same), item('b', 'decision', 'waiting', 8, same), item('c', 'decision', 'waiting', 7, same)]);
  assert.deepEqual(merged.map(({ title, count, deadlineTurn }) => [title, count, deadlineTurn]), [['a', 1, 5], ['Porez: 2', 2, 7]]);
  assert.equal(countWaitingTasks([...merged, item('s', 'idle_money', 'better'), item('i', 'decision', 'waiting', 9, { info: true })]), 3);
});

test('sakriven savjet se vraća poslije pet poteza ili kad se pogorša', () => {
  const advice = { urgency: 'better', severity: 100 };
  const hidden = { turn: 10, severity: 100 };
  assert.deepEqual([10, 14, 15].map((turn) => isTaskHidden(advice, hidden, turn)), [true, true, false]);
  assert.equal(isTaskHidden({ ...advice, severity: 125 }, hidden, 11), true);
  assert.equal(isTaskHidden({ ...advice, severity: 126 }, hidden, 11), false);
  assert.equal(isTaskHidden({ ...advice, urgency: 'waiting' }, hidden, 11), false, 'ono što čeka odluku ne može da se sakrije');
});
