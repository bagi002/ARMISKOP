import test from 'node:test';
import assert from 'node:assert/strict';
import {
  all, buildWarScenario, createArmyWithUnit, createConfederation, createSimulation, createStandardBattle, createState,
  removeTemporaryDatabase, run, staffUnit, strongTank, weakTank
} from '../helpers/warBattleTestHarness.js';

const { declareIndependence, respondIndependenceCrisis } = await import('../../src/services/confederation/independenceService.js');
const { releaseBattleEngagements } = await import('../../src/repositories/simulationBattleSettlementRepository.js');
const { releaseParticipantEngagements, settleBattlesAffectedByExits } = await import('../../src/repositories/simulationWarPeaceWriteHelpers.js');
const { battleCompletionReasonLabels } = await import('../../src/models/battleModel.js');
const { listVolunteerCandidates } = await import('../../src/repositories/independenceWar/independenceAidSupportRepository.js');
const { getNextTurnBattlePreviewRecord } = await import('../../src/services/simulationNextTurnService.js');
const { warTemplates: chronicleTemplates } = await import('../../src/chronicle/chronicleWarTemplates.js');

test.after(removeTemporaryDatabase);

// Issue #409: zaostaci poslije 1.15.0 (REQ-SW-903, REQ-SW-906, REQ-SW-907).
const orderOf = async (groupId) => JSON.parse((await all('SELECT map_order FROM simulation_army_groups WHERE id = ?;', [groupId]))[0].map_order ?? 'null');
const setOrder = (groupId, order) => run('UPDATE simulation_army_groups SET map_order = ? WHERE id = ?;', [JSON.stringify(order), groupId]);
const generalMove = { type: 'move', issuedBy: 'general', target: { cell: 999 } };
const battleOf = async (scenario) => Number((await all('SELECT id FROM simulation_battles WHERE war_id = ? ORDER BY id DESC LIMIT 1;', [scenario.warId]))[0].id);

test('jedinica pustena iz bitke gubi zastarjeli nalog generala, igracev i prinudni ostaju (REQ-SW-903)', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  const battleId = await battleOf(scenario);
  await setOrder(scenario.attackerForce.groupId, generalMove);
  await setOrder(scenario.defenderForce.groupId, { type: 'move', issuedBy: 'player', target: { cell: 5 } });
  await releaseBattleEngagements(battleId, 0);
  assert.equal(await orderOf(scenario.attackerForce.groupId), null);
  assert.equal((await orderOf(scenario.defenderForce.groupId)).issuedBy, 'player');

  const second = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(second);
  await setOrder(second.attackerForce.groupId, { ...generalMove, issuedBy: undefined });
  await setOrder(second.defenderForce.groupId, { type: 'retreat', issuedBy: 'general', forced: true, target: { cell: 7 } });
  await releaseBattleEngagements(await battleOf(second), 0);
  assert.equal(await orderOf(second.attackerForce.groupId), null, 'nalog bez autora (legacy) se briše');
  assert.equal((await orderOf(second.defenderForce.groupId)).forced, true);
});

test('bitka zatvorena povlacenjem trece drzave ima poseban razlog (REQ-SW-906)', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  const battleId = await battleOf(scenario);
  await setOrder(scenario.attackerForce.groupId, generalMove);
  const simulation = { turnNumber: 0, currentYear: 1950, currentMonth: 1 };
  await releaseParticipantEngagements(scenario.warId, [scenario.attackerParticipantId], 0, 'foreign_withdrawal');
  await settleBattlesAffectedByExits(scenario.warId, [scenario.attackerParticipantId], simulation, 'foreign_withdrawal');
  const [row] = await all('SELECT status, completion_reason FROM simulation_battles WHERE id = ?;', [battleId]);
  assert.deepEqual({ ...row }, { status: 'completed', completion_reason: 'foreign_withdrawal' });
  const reasons = await all('SELECT release_reason FROM simulation_battle_engagements WHERE battle_id = ? AND group_id = ?;', [battleId, scenario.attackerForce.groupId]);
  assert.equal(reasons[0].release_reason, 'foreign_withdrawal');
  assert.equal(await orderOf(scenario.attackerForce.groupId), null);
  assert.equal(battleCompletionReasonLabels.foreign_withdrawal, 'Povlačenje treće države iz rata');
  assert.equal(battleCompletionReasonLabels.peace_agreement, 'Mirovni sporazum', 'mir ostaje mir');
});

test('hronika: bitka zatvorena povlacenjem ne pise o miru (REQ-SW-906)', () => {
  const payload = { battleName: 'Bitka', attacker: { name: 'A' }, defender: { name: 'B' }, settled: true, withdrawal: true, outcome: 'draw', territory: 0 };
  chronicleTemplates.battle_end.forEach((template) => assert.match(template(payload).body, /povlačenjem treće države/));
  const peace = chronicleTemplates.battle_end[0]({ ...payload, withdrawal: false });
  assert.match(peace.body, /mirom/);
});

async function setupSecession(name) {
  const simulationId = await createSimulation(name);
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const macedoniaId = await createState(simulationId, 'Makedonija', 20000);
  const bulgariaId = await createState(simulationId, 'Bugarska', 30000);
  await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId, macedoniaId]);
  const declared = await declareIndependence(simulationId, macedoniaId);
  const war = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  return { simulationId, bulgariaId, warId: war.warId };
}

test('pregled bitaka prvo povlaci trecu drzavu iz rata za nezavisnost (REQ-SW-906)', async () => {
  const { simulationId, bulgariaId, warId } = await setupSecession('Povlacenje prije pregleda');
  await run(
    `INSERT INTO simulation_war_participants (simulation_id, war_id, state_id, state_name_snapshot, participant_type, side, status,
       joined_turn_number, joined_year, joined_month) VALUES (?, ?, ?, 'Bugarska', 'state', 'B', 'active', 0, 1950, 1);`,
    [simulationId, warId, bulgariaId]
  );
  await getNextTurnBattlePreviewRecord(simulationId);
  const [row] = await all('SELECT status, exit_reason FROM simulation_war_participants WHERE war_id = ? AND state_id = ?;', [warId, bulgariaId]);
  assert.deepEqual({ ...row }, { status: 'exited', exit_reason: 'independence_foreign_withdrawal' });
});

test('dobrovoljci: samo kopneni bataljoni, avijacija ne ulazi ni u prag (REQ-SW-907)', async () => {
  const simulationId = await createSimulation('Dobrovoljci');
  const stateId = await createState(simulationId, 'Bugarska', 30000);
  const { armyId, groupId: jet } = await createArmyWithUnit(simulationId, stateId, 'Vojska', 'Eskadrila', []);
  await staffUnit(simulationId, armyId, jet, { unitType: 'aviation', personnel: 40, rifles: 0 });
  for (const [name, unitType, personnel] of [['Helikopteri', 'helicopter', 30], ['PVO', 'air_defense', 60], ['Pjesadija', 'infantry', 300], ['Oklopni', 'armored', 200]]) {
    const result = await run("INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name) VALUES (?, ?, NULL, 'unit', ?);", [simulationId, armyId, name]);
    await staffUnit(simulationId, armyId, Number(result.lastID), { unitType, personnel, rifles: 0 });
  }
  const candidates = await listVolunteerCandidates(simulationId, stateId);
  assert.deepEqual(candidates.map((row) => row.name), ['Oklopni', 'Pjesadija'], 'najmanji kopneni bataljon prvi');
});
