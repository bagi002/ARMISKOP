import test from 'node:test';
import assert from 'node:assert/strict';
import {
  all, createArmyWithUnit, createConfederation, createSimulation, createState, removeTemporaryDatabase, strongTank
} from '../helpers/warBattleTestHarness.js';
import { assessSecessionChance, planSecessionCoordination } from '../../../shared/confederation/index.js';

const { run } = await import('../../src/config/database.js');
const { FOREIGN_SUPPORT_HANDLERS } = await import('../../src/services/foreign/foreignSupportHandlers.js');
const { answerPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { listSecessionPactPartnerIds } = await import('../../src/repositories/confederation/secessionCoalitionRepository.js');
const { settleAiStateDecisions } = await import('../../src/services/multiplayer/aiDecisionSettlement.js');

test.after(removeTemporaryDatabase);

// Issue #371: republika koju vodi igrac nije saveznik dok ne prihvati dogovor, i ne dobija lobiranje stava.
test('politika: igrac bez dogovora ne racuna se kao saveznik i ne dobija promjenu stava', () => {
  const player = { name: 'Slovenija', points: 200, independenceDesire: 80, player: true };
  assert.equal(assessSecessionChance({ republicPoints: 100, federalPoints: 400, partners: [player] }).chance, 20);
  assert.equal(assessSecessionChance({ republicPoints: 100, federalPoints: 400, partners: [{ ...player, pact: true }] }).ready, true);
  const plan = planSecessionCoordination({ partners: [{ ...player, stateId: 2, independenceDesire: 60 }] });
  assert.deepEqual(plan.allies.map(({ player: isPlayer, newPact, desireDelta }) => [isPlayer, newPact, desireDelta]), [[true, true, 0]]);
});

async function seed() {
  const simulationId = await createSimulation('Dogovor sa igracem');
  const serbia = await createState(simulationId, 'Srbija', 50000);
  const croatia = await createState(simulationId, 'Hrvatska', 40000);
  const slovenia = await createState(simulationId, 'Slovenija', 20000);
  const federation = await createConfederation(simulationId, 'SFRJ', [serbia, croatia, slovenia]);
  const setStance = (stateId, bias, desire) => run(
    'UPDATE simulation_confederation_members SET power_bias = ?, independence_desire = ? WHERE member_state_id = ?;', [bias, desire, stateId]
  );
  await setStance(serbia, 70, 0);
  await setStance(croatia, -30, 80);
  await setStance(slovenia, -20, 60);
  const player = await run('INSERT INTO simulation_players (simulation_id, name) VALUES (?, ?);', [simulationId, 'Igrac 1']);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [Number(player.lastID), slovenia]);
  await createArmyWithUnit(simulationId, federation, 'JNA', 'Federalna jedinica', [{ ...strongTank, quantity: 30 }]);
  await createArmyWithUnit(simulationId, serbia, 'Vojska Srbije', 'Lojalna jedinica', [strongTank]);
  await createArmyWithUnit(simulationId, croatia, 'Vojska Hrvatske', 'Republicka jedinica', [{ ...strongTank, quantity: 5 }]);
  await createArmyWithUnit(simulationId, slovenia, 'Teritorijalna odbrana', 'Republicka jedinica', [{ ...strongTank, quantity: 20 }]);
  const relationOf = (left, right) => ([left, right].includes(federation) ? -50 : 10);
  const world = { simulationId, stateId: croatia, stateName: 'Hrvatska', enemies: new Map(), holderByCell: new Map(), relationOf };
  const params = { leaveRelation: -20, leaveForKinState: false, contributionPercent: 10 };
  const handler = FOREIGN_SUPPORT_HANDLERS['foreign.confederation'];
  const plan = () => handler.plan(world, params);
  const execute = async (turnNumber) => {
    const report = { done: [], failed: [], skipped: [], notes: [] };
    await handler.execute({ simulationId, world, plan: await plan(), params, report, turnNumber });
  };
  return { simulationId, croatia, slovenia, federation, plan, execute };
}

const offersOf = (simulationId) => all(
  "SELECT id, state_id, status, payload_json FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'secession_pact_offer' ORDER BY id;",
  [simulationId]
);
const pactEvents = (simulationId) => all("SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'secession_pact';", [simulationId]);

test('AI republika ne sklapa dogovor umjesto igraca: samo salje ponudu, a prihvatanje stvara dogovor', async () => {
  const { simulationId, croatia, slovenia, federation, plan, execute } = await seed();
  const desireBefore = (await all('SELECT independence_desire AS d FROM simulation_confederation_members WHERE member_state_id = ?;', [slovenia]))[0].d;
  // Bez saveznika sansa je mala: Hrvatska ceka i lobira.
  assert.equal((await plan()).actions.some(({ action }) => action === 'declare_independence'), false);

  await execute(3);
  await execute(3);
  await execute(4);
  assert.equal((await pactEvents(simulationId)).length, 0);
  const lobbied = await all("SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'secession_coordination';", [simulationId]);
  assert.equal(lobbied.length, 0);
  const desireAfter = (await all('SELECT independence_desire AS d FROM simulation_confederation_members WHERE member_state_id = ?;', [slovenia]))[0].d;
  assert.equal(desireAfter, desireBefore);
  const offers = await offersOf(simulationId);
  assert.equal(offers.length, 1);
  assert.equal(offers[0].state_id, slovenia);
  assert.equal(offers[0].status, 'pending');

  // Dok igrac ne odgovori, Hrvatska nema saveznika i ne proglasava.
  assert.equal((await plan()).actions.some(({ action }) => action === 'declare_independence'), false);

  await answerPendingDecision(simulationId, slovenia, offers[0].id, 'confirm');
  assert.equal((await pactEvents(simulationId)).length, 1);
  assert.ok((await listSecessionPactPartnerIds(simulationId, federation, slovenia)).has(croatia));
  assert.equal((await offersOf(simulationId))[0].status, 'confirmed');
  // Sansa je dovoljna, ali republika je jos nespremna (REQ-SW-896): priprema se, pa proglasava poslije roka pripreme.
  const preparing = await plan();
  assert.equal(preparing.actions.some(({ action }) => action === 'declare_independence'), false);
  assert.match(preparing.notes.join(' '), /republika se priprema/);
  for (let turn = 5; turn <= 8; turn += 1) await execute(turn);
  const [declare] = (await plan()).actions;
  assert.equal(declare.action, 'declare_independence');
});

test('odbijena ponuda ne stvara dogovor i ne ponavlja se odmah; AI vlada ne prihvata ponudu umjesto igraca', async () => {
  const { simulationId, slovenia, execute } = await seed();
  await execute(3);
  const [offer] = await offersOf(simulationId);
  await answerPendingDecision(simulationId, slovenia, offer.id, 'reject');
  await execute(4);
  assert.equal((await offersOf(simulationId)).length, 1);
  assert.equal((await pactEvents(simulationId)).length, 0);
  await execute(16);
  assert.equal((await offersOf(simulationId)).length, 2);

  // Ako republiku igraca vodi AI vlada, ponuda se zatvara odbijanjem, nikad prihvatanjem.
  await settleAiStateDecisions(simulationId, new Set([slovenia]));
  assert.equal((await pactEvents(simulationId)).length, 0);
  assert.equal((await offersOf(simulationId)).every((entry) => entry.status !== 'pending' && entry.status !== 'confirmed'), true);
});
