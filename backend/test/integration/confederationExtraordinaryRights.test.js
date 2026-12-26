import assert from 'node:assert/strict';
import test from 'node:test';
import { createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { saveMandateOptionRow } = await import('../../src/repositories/government/mandateRepository.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { syncConfederationMemberWars } = await import('../../src/services/confederation/confederationMemberWarSyncService.js');
const { saveMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { loadRightsDemandAvailability } = await import('../../src/services/confederation/rightsDemandAvailability.js');
const { openPlayerRightsProposal } = await import('../../src/services/confederation/rightsProposePulse.js');
const { FOREIGN_SUPPORT_HANDLERS } = await import('../../src/services/foreign/foreignSupportHandlers.js');
const { sendAiRightsDemand } = await import('../../src/services/confederation/aiRightsDemandService.js');
const { answerPendingDecision, getOpenPendingDecisionsForSimulation } = await import('../../src/services/government/pendingDecisionService.js');
const { findLatestRightsDemand } = await import('../../src/repositories/confederation/rightsAnswerRepository.js');

test.after(removeTemporaryDatabase);

test('vanredni predlog igrača koristi isti zahtjev, blokira duplikate i čeka četiri poteza', async () => {
  const simulationId = await createSimulation('Vanredni zahtjev igrača');
  const stateId = await createState(simulationId, 'Republika', 100);
  const confederationId = await createConfederation(simulationId, 'Federacija', [stateId]);
  await run('UPDATE simulations SET turn_number = 7, current_month = 4 WHERE id = ?;', [simulationId]);
  await saveMemberRules(simulationId, confederationId, stateId, { independenceDesire: 70 });
  await setRelationValue(simulationId, confederationId, stateId, -29, 7);
  await assert.rejects(openPlayerRightsProposal(simulationId, stateId), { code: 'confederation_rights_window_closed' });

  await setRelationValue(simulationId, confederationId, stateId, -30, 7);
  const first = await openPlayerRightsProposal(simulationId, stateId);
  assert.equal((await openPlayerRightsProposal(simulationId, stateId)).id, first.id);
  await answerPendingDecision(simulationId, stateId, first.id, 'confirm', null, { contributionPercent: 17 });
  const demand = await findLatestRightsDemand(simulationId, confederationId, stateId);
  assert.equal(demand.payload.contributionPercent, 17);
  assert.equal(demand.payload.rightsWindow, 'extraordinary');
  await assert.rejects(openPlayerRightsProposal(simulationId, stateId), /prethodnom zahtjevu/);
  const open = await getOpenPendingDecisionsForSimulation(simulationId);
  const waiting = open.pending.find(({ kind }) => kind === 'confederation_rights_demand');
  await answerPendingDecision(simulationId, confederationId, waiting.id, 'reject');
  await run('UPDATE simulations SET turn_number = 10 WHERE id = ?;', [simulationId]);
  await assert.rejects(openPlayerRightsProposal(simulationId, stateId), /poteza 11/);
  await run('UPDATE simulations SET turn_number = 11 WHERE id = ?;', [simulationId]);
  assert.equal((await openPlayerRightsProposal(simulationId, stateId)).payload.rightsWindow, 'extraordinary');
});

test('AI prvo traži ustupke i čeka odgovor prije otcjepljenja', async () => {
  const simulationId = await createSimulation('Vanredni zahtjev AI');
  const stateId = await createState(simulationId, 'Republika', 100);
  const opponent = await createState(simulationId, 'Protivnik', 100);
  const confederationId = await createConfederation(simulationId, 'Federacija', [stateId]);
  await run("UPDATE simulations SET turn_number = 7, current_month = 4, mode = 'single_player' WHERE id = ?;", [simulationId]);
  await saveMemberRules(simulationId, confederationId, stateId, {
    independenceDesire: 90, powerBias: -40, unAllowed: false, armyAllowed: false
  });
  await setRelationValue(simulationId, confederationId, stateId, -70, 7);
  const world = { simulationId, stateId, enemies: new Map(), holderByCell: new Map(), relationOf: () => -70 };
  const handler = FOREIGN_SUPPORT_HANDLERS['foreign.confederation'];
  const params = { leaveRelation: -20, leaveForKinState: false, contributionPercent: 10 };
  await saveMandateOptionRow({
    simulationId, stateId, post: 'foreign', optionKey: 'foreign.confederation', enabled: true, params, turnNumber: 7
  });
  const warId = await insertSimulationWar(simulationId, {
    name: 'Vanjski rat', sideAName: 'Federacija', sideBName: 'Protivnik',
    sideAParticipantIds: [confederationId], sideBParticipantIds: [opponent]
  });
  const sync = async () => (await syncConfederationMemberWars(simulationId, { warId })).synced[0]?.results[0];
  assert.equal((await sync())?.action, 'deferred');
  const { actions: [action] } = await handler.plan(world, params);
  assert.equal(action.action, 'rights_demand');
  const id = await sendAiRightsDemand(simulationId, stateId, action);
  assert.ok(id);
  assert.equal(await sendAiRightsDemand(simulationId, stateId, action), null);
  assert.equal((await handler.plan(world, params)).actions.length, 0);
  assert.equal((await sync())?.action, 'deferred');
  await answerPendingDecision(simulationId, confederationId, id, 'reject');
  await run('UPDATE simulations SET turn_number = 8 WHERE id = ?;', [simulationId]);
  assert.equal((await handler.plan(world, params)).actions[0].action, 'declare_independence');

  await run('UPDATE simulations SET current_year = start_year + 2, current_month = 1 WHERE id = ?;', [simulationId]);
  assert.equal((await loadRightsDemandAvailability(simulationId, stateId)).window, 'regular');
});
