import assert from 'node:assert/strict';
import test from 'node:test';
import { buildUnResolutionPayload, pickUnProposal } from '../../../shared/government/foreignUnProposalPolicy.js';
import { all, createArmyWithUnit, createStandardBattle, removeTemporaryDatabase, run, strongTank } from '../helpers/warBattleTestHarness.js';
import { buildUnScenario, grantUnMandate, proposeUnResolution, recordPactBreach, lastBattleId } from '../helpers/unContingentTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { insertCity } = await import('../../src/repositories/simulationCityRepository.js');
const { insertSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { isProtectedUprisingBattle } = await import('../../src/repositories/un/unUprisingRepository.js');
const { findActiveUnWarMandate } = await import('../../src/repositories/simulationUnWarMandateRepository.js');
const { findActivePeacekeepingAuthorization } = await import('../../src/repositories/un/unPeacekeepingRepository.js');
const { getSimulationUnSnapshot } = await import('../../src/repositories/simulationUnReadRepository.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { contributePeacekeepingRecord } = await import('../../src/services/simulationUnService.js');
const { settleBattle } = await import('../../src/repositories/simulationBattleSettlementRepository.js');

test.after(removeTemporaryDatabase);

test('neutralna članica predlaže misiju za svaki nepokriven rat i preskače nedavno odbijanje', () => {
  const world = { stateId: 99, stateName: 'Neutralna država', ownStates: new Set([99]), allies: new Set(), enemies: new Set() };
  const params = { proposePeacekeeping: true, autoProposeInConflict: false };
  const wars = [21, 9, 15].map((warId) => ({ warId, name: `Rat ${warId}`, sides: { A: [1], B: [2] } }));
  const resolutions = [
    { peacekeepingMission: { durationTurns: 12 }, status: 'adopted' },
    { peacekeepingMission: { warId: 9, durationTurns: 12 }, status: 'adopted' },
    { peacekeepingMission: { warId: 15, durationTurns: 12 }, status: 'rejected', decidedYear: 2000, decidedMonth: 1 }
  ];
  const first = pickUnProposal(world, params, { resolutions, nowMonthIndex: 2000 * 12 + 11 }, wars);
  assert.equal(first.warId, 21);
  assert.deepEqual(buildUnResolutionPayload(world, first).peacekeepingMission, { warId: 21, durationTurns: 12 });
  const retry = pickUnProposal(world, params, { resolutions, nowMonthIndex: 2001 * 12 }, wars);
  assert.equal(retry.warId, 15);
});

test('mirovna misija se upisuje uz rat, sprečava duplikat i prestaje s njegovim završetkom', async () => {
  const scenario = await buildUnScenario();
  const payload = { peacekeepingMission: { warId: scenario.warId, durationTurns: 8 } };
  const adopted = await proposeUnResolution(scenario, payload);
  assert.equal(adopted.status, 'adopted');
  assert.equal((await findActivePeacekeepingAuthorization(scenario.simulationId)).warId, scenario.warId);
  await assert.rejects(proposeUnResolution(scenario, payload), /već postoji.*mirovna misija/);
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [scenario.warId]);
  assert.equal(await findActivePeacekeepingAuthorization(scenario.simulationId), null);
});

test('članica bira stariju važeću misiju; završena misija ne preusmjerava bataljon', async () => {
  const scenario = await buildUnScenario();
  const { simulationId, warId, attackerStateId, defenderStateId, attackerForce } = scenario;
  const first = await proposeUnResolution(scenario, { peacekeepingMission: { warId, durationTurns: 8 } });
  const secondWarId = await insertSimulationWar(simulationId, {
    name: 'Drugi rat', sideAName: 'A', sideBName: 'B',
    sideAParticipantIds: [attackerStateId], sideBParticipantIds: [defenderStateId]
  });
  const second = await proposeUnResolution(scenario, {
    peacekeepingMission: { warId: secondWarId, durationTurns: 14 }
  });
  const snapshot = async () => (await getSimulationUnSnapshot(simulationId)).peacekeeping;
  const initial = await snapshot();
  assert.deepEqual(initial.authorizations.map(({ resolutionId }) => resolutionId), [second.id, first.id]);
  assert.equal(initial.authorizations[0].warName, 'Drugi rat');
  assert.equal(initial.authorization.resolutionId, second.id);

  const send = ({ armyId, groupId }, resolutionId) => contributePeacekeepingRecord(simulationId, {
    contributorStateId: attackerStateId, armyId, groupId, resolutionId
  });
  const sent = await send(attackerForce, first.id);
  assert.equal(sent.peacekeepingContribution.resolutionId, first.id);
  assert.equal(sent.peacekeepingContribution.durationTurns, 8);
  assert.equal((await snapshot()).contingents[0].resolutionId, first.id);

  const extra = await createArmyWithUnit(simulationId, attackerStateId, 'Druga vojska', 'Drugi bataljon', [strongTank]);
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [warId]);
  await assert.rejects(send(extra, first.id), { code: 'peacekeeping_unauthorized' });
  const [group] = await all('SELECT army_id FROM simulation_army_groups WHERE id = ?;', [extra.groupId]);
  assert.equal(group.army_id, extra.armyId);
  assert.deepEqual((await snapshot()).authorizations.map(({ resolutionId }) => resolutionId), [second.id]);

  const fallback = await send(extra);
  assert.equal(fallback.peacekeepingContribution.resolutionId, second.id);
  assert.equal(fallback.peacekeepingContribution.durationTurns, 14);
});

test('ustanak ograničava i ranije vojne mandate, a odbrana uz UN ne osvaja teritoriju', async () => {
  const scenario = await buildUnScenario();
  const { simulationId, warId, attackerStateId, defenderStateId } = scenario;
  await recordPactBreach(scenario, attackerStateId, defenderStateId);
  assert.equal((await grantUnMandate(scenario, 'B', 'full_support')).status, 'adopted');
  await insertUprising(simulationId, {
    stateId: defenderStateId, targetStateId: attackerStateId, warId, turnNumber: 0, cityIds: [], cellCount: 1
  });
  assert.equal((await findActiveUnWarMandate(simulationId, warId)).missionMode, 'defend_only');
  await assert.rejects(grantUnMandate(scenario, 'A', 'restore_territory'), /U ustanku UN može samo braniti/);
  await createStandardBattle(scenario, {
    defenderGroupIds: [scenario.defenderForce.groupId, scenario.firstUnForce.groupId]
  });
  const id = await lastBattleId();
  const [battle] = await all('SELECT * FROM simulation_battles WHERE id = ?;', [id]);
  const outcome = await settleBattle({ ...battle, front_position: -100 }, {
    completionReason: 'defender_concludes', allowTerritoryOverride: true,
    simulation: { turnNumber: 1, currentYear: 1950, currentMonth: 4 }
  });
  assert.equal(outcome.transferredTerritory, 0);
});

test('UN štiti prvobitni grad ustanka, a drugi okupirani grad je izvan zaštite', async () => {
  const { simulationId, attackerStateId: host, defenderStateId: rebel } = await buildUnScenario();
  const addCity = (name, cell) => insertCity(simulationId, rebel, { name, cell, isCapital: false, population: 100, infrastructure: 50 });
  const original = await addCity('Prvobitni grad', 0);
  await addCity('Naknadno okupirani grad', 1);
  await insertSimulationMap({
    simulationId, seed: 'un-protection', generatorVersion: 'hex-v1', cellKm2: 100, cols: 3, rows: 1,
    landCells: [0, 1, 2], holders: [rebel, rebel, rebel], officials: [host, host, rebel], anchors: {}
  });
  const uprising = { rebelId: rebel, cityIds: [original] };
  assert.equal(await isProtectedUprisingBattle(simulationId, uprising, rebel, [0]), true);
  assert.equal(await isProtectedUprisingBattle(simulationId, uprising, rebel, [0, 1]), false);
  assert.equal(await isProtectedUprisingBattle(simulationId, uprising, rebel, [2]), true);
});
