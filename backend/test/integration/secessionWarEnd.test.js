import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFEDERATION_WAR_FATIGUE_TURNS,
  EXPIRY_SPLIT_PERCENT,
  REPUBLIC_MIN_RESIST_TURNS,
  assessSecessionLoss,
  assessSecessionWarFatigue,
  confederationFatigueTurns,
  countLobbySupport,
  republicLossThreshold,
  withSecessionSplitBonus
} from '../../../shared/confederation/index.js';
import { decideSecessionOutcome } from '../../src/services/confederation/secessionPeaceAssessment.js';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { declareIndependence, respondIndependenceCrisis } = await import('../../src/services/confederation/independenceService.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { listActiveWarSides } = await import('../../src/repositories/premier/premierWarRepository.js');
const {
  executeSecessionLobby, loadSecessionLobbySupport, loadSecessionWarContext, planSecessionLobby
} = await import('../../src/services/confederation/secessionLobbyService.js');

test.after(removeTemporaryDatabase);

const params = { lostTerritoryPercent: 20 };
const crisis = { confederationStateId: 1, republicStateId: 2 };
// Front iz ugla republike: KF drzi 6 od 10 celija republike (60%).
const republicFront = { ourPoints: 10, theirPoints: 20, weHold: 0, theyHold: 6, ourTerritory: 10, theirTerritory: 100 };
const kfFront = { ourPoints: 20, theirPoints: 10, weHold: 6, theyHold: 0, ourTerritory: 100, theirTerritory: 10 };

test('udio jedinica koje prelaze republici je veci za 10 procentnih poena', () => {
  assert.equal(withSecessionSplitBonus(30), 40);
  assert.equal(withSecessionSplitBonus(25), 35);
  assert.equal(withSecessionSplitBonus(95), 100);
  assert.equal(EXPIRY_SPLIT_PERCENT, 60);
});

test('republika ne prihvata povratak prije 8 poteza rata osim kod sloma', () => {
  assert.equal(republicLossThreshold(params), 50);
  assert.equal(assessSecessionLoss({ role: 'republic', front: republicFront, duration: 3 }, params).losing, false);
  assert.equal(assessSecessionLoss({ role: 'republic', front: republicFront, duration: REPUBLIC_MIN_RESIST_TURNS }, params).losing, true);
  // 40% okupacije posle 8 poteza: ispod praga 50% -> i dalje se bori.
  const partial = { ...republicFront, theyHold: 4 };
  assert.equal(assessSecessionLoss({ role: 'republic', front: partial, duration: 10 }, params).losing, false);
  // Slom (90%) vazi odmah.
  const collapse = { ...republicFront, theyHold: 9 };
  assert.equal(assessSecessionLoss({ role: 'republic', front: collapse, duration: 1 }, params).losing, true);
  // KF i dalje koristi prag premijera.
  assert.equal(assessSecessionLoss({ role: 'confederation', front: republicFront, duration: 1 }, params).losing, true);
});

test('republika odbija povratak u ranom ratu, a prihvata ga posle dugog otpora', () => {
  assert.equal(decideSecessionOutcome(crisis, 2, 'reintegration', republicFront, params, { duration: 2 }).accept, false);
  assert.equal(decideSecessionOutcome(crisis, 2, 'reintegration', republicFront, params, { duration: 9 }).accept, true);
  assert.equal(decideSecessionOutcome(crisis, 2, 'independence', republicFront, params, { duration: 0 }).accept, true);
});

test('KF prihvata nezavisnost kada rat predugo traje, brze uz lobiranje', () => {
  assert.equal(confederationFatigueTurns(0), CONFEDERATION_WAR_FATIGUE_TURNS);
  assert.equal(confederationFatigueTurns(2), 10);
  assert.equal(confederationFatigueTurns(9), 8);
  const holding = { ...kfFront, weHold: 2 };
  assert.equal(decideSecessionOutcome(crisis, 1, 'independence', holding, params, { duration: 11 }).accept, false);
  assert.equal(decideSecessionOutcome(crisis, 1, 'independence', holding, params, { duration: 12 }).accept, true);
  assert.equal(decideSecessionOutcome(crisis, 1, 'independence', holding, params, { duration: 9, lobbySupport: 3 }).accept, true);
  // Republika koja gubi (60% okupirano posle 12 poteza) ne dobija priznanje; KF ceka njenu predaju.
  assert.equal(decideSecessionOutcome(crisis, 1, 'independence', kfFront, params, { duration: 20 }).accept, false);
  assert.equal(assessSecessionWarFatigue({ duration: 30, republicLosing: true }).tooLong, false);
});

test('podrska: mandat UN, mirovna misija i republike sa odnosom bar 25', () => {
  assert.equal(countLobbySupport({ unMandate: true, unPeacekeeping: true, republicRelations: [30, 24, 25] }), 4);
  assert.equal(countLobbySupport({}), 0);
});

test('republika u ratu lobira kod drugih republika i UN skracuje cekanje KF', async () => {
  const simulationId = await createSimulation('Lobiranje');
  const serbia = await createState(simulationId, 'Srbija', 100);
  const croatia = await createState(simulationId, 'Hrvatska', 100);
  const slovenia = await createState(simulationId, 'Slovenija', 100);
  const federation = await createConfederation(simulationId, 'SFRJ', [serbia, croatia, slovenia]);
  const declared = await declareIndependence(simulationId, croatia);
  const { warId } = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  const war = (await listActiveWarSides(simulationId)).find((entry) => entry.warId === warId);
  const kfSide = new Set(war.sides.A);
  const expectedTargets = [serbia, slovenia].filter((id) => !kfSide.has(id));

  const world = { simulationId, stateId: croatia, stateNames: new Map() };
  const plan = await planSecessionLobby(world);
  assert.deepEqual(plan.actions.map((action) => action.targetId), expectedTargets);
  assert.equal(await planSecessionLobby({ ...world, stateId: serbia }), null);

  for (const action of plan.actions) {
    assert.equal(await executeSecessionLobby(simulationId, world, action, 5), true);
    assert.equal(await executeSecessionLobby(simulationId, world, action, 5), false, 'jednom po potezu');
  }
  const events = await all("SELECT state_b_id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'secession_lobby';", [simulationId]);
  assert.equal(events.length, expectedTargets.length);

  const crisis = { confederationStateId: federation, republicStateId: croatia };
  for (const id of expectedTargets) await setRelationValue(simulationId, croatia, id, 40, 5);
  await run(
    `INSERT INTO simulation_un_resolutions (simulation_id, resolution_number, title, description, proposer_state_id, status,
       war_mandate_war_id, war_mandate_side) VALUES (?, 1, 'Mandat', 'Mandat', ?, 'adopted', ?, 'B');`,
    [simulationId, slovenia, warId]
  );
  const support = await loadSecessionLobbySupport(simulationId, crisis, war);
  assert.equal(support.unMandate, true);
  assert.equal(support.total, 1 + expectedTargets.length);
  const context = await loadSecessionWarContext(simulationId, crisis, war, war.startTurn + 9);
  assert.deepEqual(context, { duration: 9, lobbySupport: 1 + expectedTargets.length });
});
