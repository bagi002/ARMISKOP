import test from 'node:test';
import assert from 'node:assert/strict';
import {
  all, createArmyWithUnit, createConfederation, createSimulation, createState, removeTemporaryDatabase, strongTank
} from '../helpers/warBattleTestHarness.js';
import {
  SECESSION_PREPARATION, assessSecessionReadiness, resolvePreparationBudget, resolvePreparationLevel
} from '../../../shared/confederation/index.js';
import { resolveMilitaryDesire } from '../../../shared/government/index.js';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { secessionKeyCityWeights, secessionPreparationBorders } from '../../../shared/military/generalSecessionPosts.js';

const { run } = await import('../../src/config/database.js');
const { FOREIGN_SUPPORT_HANDLERS } = await import('../../src/services/foreign/foreignSupportHandlers.js');
const { loadFinanceState } = await import('../../src/services/finance/financeContext.js');
const { loadSecessionPreparation } = await import('../../src/services/confederation/secessionPreparationService.js');

test.after(removeTemporaryDatabase);

// REQ-SW-896: jacina pripreme raste postepeno sa potezima i zeljom; republika igraca i mirna republika se ne pripremaju.
test('jacina pripreme: postepen rast, prag zelje i odnosa, igrac se ne dira', () => {
  const level = (turnsPrepared, extra = {}) => resolvePreparationLevel({ independenceDesire: 80, relation: -30, turnsPrepared, ...extra });
  assert.equal(level(0), 0.1);
  assert.ok(level(0) < level(3) && level(3) < level(7));
  assert.equal(level(7), level(30));
  assert.equal(level(3, { independenceDesire: 59 }), 0);
  assert.equal(level(3, { relation: SECESSION_PREPARATION.relationBelow }), 0);
  assert.equal(level(3, { player: true }), 0);
  // Svaki potez raste najvise za 1/8 pune jacine (bez naglih skokova).
  for (let turn = 0; turn < 8; turn += 1) assert.ok(level(turn + 1) - level(turn) <= 0.11);
});

test('budzet pripreme: umjeren faktor do 1.3 i rezerva do 20% granice', () => {
  assert.deepEqual(resolvePreparationBudget(0, 1000), { factor: 1, reserve: 0 });
  assert.deepEqual(resolvePreparationBudget(1, 1000), { factor: 1.3, reserve: 200 });
  const base = { fill: 100, growth: 100, cap: 10000 };
  assert.equal(resolveMilitaryDesire(base).desired, 200);
  const prepared = resolveMilitaryDesire({ ...base, preparationFactor: 1.3, preparationReserve: 500 });
  assert.equal(prepared.desired, 500);
  assert.equal(prepared.preparationBoosted, true);
  assert.equal(prepared.invests, true);
  assert.equal(resolveMilitaryDesire({ ...base, preparationFactor: 1.3, preparationReserve: 100 }).desired, 260);
  // U ratu priprema ne mijenja zelju; granica kase vazi i dalje.
  assert.equal(resolveMilitaryDesire({ ...base, atWar: true, preparationFactor: 1.3 }).desired, 270);
  assert.equal(resolveMilitaryDesire({ ...base, cap: 220, preparationFactor: 1.3, preparationReserve: 500 }).desired, 220);
});

test('spremnost: snaga i rezerva, a rok pripreme sprjecava vjecno odlaganje', () => {
  const weak = assessSecessionReadiness({ republicPoints: 100, federalPoints: 400, reserveTurns: 0 });
  assert.equal(weak.ready, false);
  assert.equal(weak.score, 33);
  const strong = assessSecessionReadiness({ republicPoints: 300, federalPoints: 400, reserveTurns: 0.6 });
  assert.equal(strong.ready, true);
  assert.equal(assessSecessionReadiness({ republicPoints: 100, federalPoints: 400, turnsPrepared: SECESSION_PREPARATION.maxTurns }).ready, true);
});

// Mapa 40x1: celije 0..19 republika (1), 20..39 KF (2); granica je celija 19, ~10.7 km po celiji.
function gridWorld(level) {
  const grid = createHexGrid(40, 1);
  return {
    grid, ownStates: new Set([1]), stateId: 1,
    holderByCell: new Map(Array.from({ length: 40 }, (_, cell) => [cell, cell < 20 ? 1 : 2])),
    cities: [
      { id: 1, cell: 0, population: 100 }, { id: 2, cell: 4, population: 500 }, { id: 3, cell: 17, population: 50 },
      { id: 4, cell: 5, population: 10 }, { id: 5, cell: 30, population: 900 }
    ],
    secessionPrep: level ? { level, hostileIds: [2] } : null
  };
}

test('raspored: priprema pojacava granicu sa KF i kljucne gradove, bez pripreme nista', async () => {
  const empty = gridWorld(0);
  assert.deepEqual(secessionPreparationBorders(empty), []);
  assert.equal(secessionKeyCityWeights(empty).size, 0);
  const { buildCityPosts } = await import('../../../shared/military/generalPeacePosts.js');
  const world = { ...gridWorld(0.5), relationOf: () => 0, relations: { allies: {}, ownStates: {} } };
  const [border] = secessionPreparationBorders(world);
  assert.deepEqual(border.cells, [19]);
  assert.equal(border.weight, 1.4);
  const keys = secessionKeyCityWeights(world);
  assert.deepEqual([...keys.keys()].sort(), [1, 2, 3]);
  assert.equal(keys.get(2).weight, 1.25);
  const posts = buildCityPosts(world, []);
  const weightOf = (id) => posts.find((post) => post.cityId === id).weight;
  assert.equal(weightOf(3), 1.4);
  assert.equal(weightOf(2), 1.25);
  assert.equal(weightOf(4), 1);
  assert.ok(posts.find((post) => post.cityId === 3).reasons.some((reason) => /priprema za nezavisnost/.test(reason)));
});

async function seedRepublic(armyQuantity) {
  const simulationId = await createSimulation('Priprema nezavisnosti');
  const [serbia, croatia] = [await createState(simulationId, 'Srbija', 50000), await createState(simulationId, 'Hrvatska', 40000)];
  const federation = await createConfederation(simulationId, 'SFRJ', [serbia, croatia]);
  await run('UPDATE simulation_confederation_members SET power_bias = ?, independence_desire = ? WHERE member_state_id = ?;', [-30, 85, croatia]);
  await createArmyWithUnit(simulationId, federation, 'JNA', 'Federalna jedinica', [{ ...strongTank, quantity: 10 }]);
  await createArmyWithUnit(simulationId, croatia, 'Vojska Hrvatske', 'Republicka jedinica', [{ ...strongTank, quantity: armyQuantity }]);
  const world = { simulationId, stateId: croatia, stateName: 'Hrvatska', enemies: new Map(), holderByCell: new Map(), relationOf: (a, b) => ([a, b].includes(federation) ? -50 : 10) };
  const params = { leaveRelation: -20, leaveForKinState: false, contributionPercent: 10 };
  const handler = FOREIGN_SUPPORT_HANDLERS['foreign.confederation'];
  const execute = async (turnNumber) => {
    const report = { done: [], failed: [], skipped: [], notes: [] };
    await handler.execute({ simulationId, world, plan: await handler.plan(world, params), params, report, turnNumber });
  };
  return { simulationId, croatia, federation, world, plan: () => handler.plan(world, params), execute };
}

// REQ-SW-896: nespremna republika se priprema (zapis poteza) umjesto da proglasi, a poslije roka proglasava.
test('nespremna republika se priprema i proglasava tek poslije roka pripreme', async () => {
  const { simulationId, croatia, plan, execute } = await seedRepublic(7);
  // Prazne kase: bez finansijske rezerve spremnost ostaje ispod praga.
  await loadFinanceState(simulationId, croatia);
  await run('UPDATE simulation_state_budget_pots SET balance = 0 WHERE state_id = ?;', [croatia]);
  await run('UPDATE simulation_states SET starting_budget = 0 WHERE id = ?;', [croatia]);
  const first = await plan();
  assert.equal(first.actions.some(({ action }) => action === 'declare_independence'), false);
  assert.match(first.notes.join(' '), /Otcjepljenje odloženo: spremnost \d+%.*republika se priprema/);
  assert.ok(first.actions.some(({ action }) => action === 'secession_preparation'));

  // Dva izvrsenja istog poteza zapisuju jedan potez pripreme.
  await execute(1);
  for (let turn = 1; turn <= SECESSION_PREPARATION.maxTurns; turn += 1) await execute(turn);
  const events = await all("SELECT kind FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'secession_preparation';", [simulationId]);
  assert.equal(events.length, SECESSION_PREPARATION.maxTurns);
  const prepared = await loadSecessionPreparation(simulationId, croatia);
  assert.equal(prepared.turns, SECESSION_PREPARATION.maxTurns);
  assert.ok(prepared.level > 0.5);

  const [declare] = (await plan()).actions;
  assert.equal(declare.action, 'declare_independence');
});

test('spremna republika (jaka vojska) proglasava odmah', async () => {
  const { plan } = await seedRepublic(40);
  const [first] = (await plan()).actions;
  assert.equal(first.action, 'declare_independence');
});

test('republika koju vodi igrac se ne priprema', async () => {
  const { simulationId, croatia, plan } = await seedRepublic(1);
  assert.ok((await loadSecessionPreparation(simulationId, croatia)).level > 0);
  const player = await run('INSERT INTO simulation_players (simulation_id, name) VALUES (?, ?);', [simulationId, 'Igrac 1']);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [Number(player.lastID), croatia]);
  assert.equal(await loadSecessionPreparation(simulationId, croatia), null);
  const waiting = await plan();
  assert.equal(waiting.actions.some(({ action }) => action === 'secession_preparation'), false);
});
