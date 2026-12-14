import test from 'node:test';
import assert from 'node:assert/strict';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase } from './warBattleTestHarness.js';
import {
  advanceStanceUnderPressure, concessionDeprivation, findSecessionOpportunity, wantsOpportuneSecession
} from '../../shared/confederation/index.js';

const { run } = await import('../src/config/database.js');
const { declareIndependence, respondIndependenceCrisis } = await import('../src/services/confederation/independenceService.js');
const { FOREIGN_SUPPORT_HANDLERS } = await import('../src/services/foreign/foreignSupportHandlers.js');

test.after(removeTemporaryDatabase);

const NO_RIGHTS = { contributionPercent: 93, armyAllowed: false, armyLimit: null, unAllowed: false };
const FULL_RIGHTS = { contributionPercent: 20, armyAllowed: true, armyLimit: null, unAllowed: true };

// REQ-SW-787: prilika je dogadjaj; vracena republika istu priliku ne koristi dvaput.
test('prilika: druga clanica, rat KF ili slaba KF, a dogadjaj prije povratka se ne racuna', () => {
  const left = { secessions: [{ name: 'Makedonija', declaredTurn: 10, atWar: false }], turnNumber: 14 };
  assert.match(findSecessionOpportunity(left), /Makedonija/);
  assert.equal(findSecessionOpportunity({ ...left, turnNumber: 15 }), null);
  const fighting = { secessions: [{ name: 'Makedonija', declaredTurn: 10, atWar: true }], turnNumber: 40 };
  assert.match(findSecessionOpportunity(fighting), /ratuje/);
  assert.equal(findSecessionOpportunity({ ...fighting, returnedTurn: 11 }), null);
  assert.match(findSecessionOpportunity({ ...fighting, returnedTurn: 9 }), /ratuje/);
  assert.match(findSecessionOpportunity({ wars: [{ name: 'Rat', sinceTurn: 5 }], turnNumber: 8, returnedTurn: 4 }), /u ratu/);
  assert.match(findSecessionOpportunity({ forceRatio: 1.1, turnNumber: 8, returnedTurn: 4 }), /slaba/);
  assert.equal(findSecessionOpportunity({ forceRatio: 1.2, turnNumber: 8 }), null);
  assert.equal(wantsOpportuneSecession({ independenceDesire: 69, relation: -50 }), false);
  assert.equal(wantsOpportuneSecession({ independenceDesire: 70, relation: 29 }), true);
  assert.equal(wantsOpportuneSecession({ independenceDesire: 90, relation: 30 }), false);
});

// REQ-SW-788: sto su ustupci manji, teznja brze raste; autonomija i lojalne clanice ostaju po rasporedu.
test('mali ustupci ubrzavaju teznju ka nezavisnosti', () => {
  assert.ok(Math.abs(concessionDeprivation(NO_RIGHTS) - 1) < 1e-9);
  assert.equal(concessionDeprivation(FULL_RIGHTS), 0);
  const schedule = [{ fromYear: 1990, toYear: 1991, powerBias: -15, independenceDesire: 65 }];
  const desireAfter = (desire, rights, plan = schedule) => (
    advanceStanceUnderPressure({ powerBias: -11, independenceDesire: desire }, plan, 1991, rights).after.independenceDesire);
  assert.equal(desireAfter(55, FULL_RIGHTS), 58);
  assert.equal(desireAfter(55, NO_RIGHTS), 60);
  assert.equal(desireAfter(79, NO_RIGHTS), 80);
  assert.equal(desireAfter(80, NO_RIGHTS), 80);
  assert.equal(desireAfter(80, FULL_RIGHTS), 77);
  assert.equal(desireAfter(87, NO_RIGHTS, []), 90);
  assert.equal(desireAfter(87, FULL_RIGHTS, []), 87);
  assert.equal(desireAfter(50, NO_RIGHTS, []), 50);
  assert.equal(desireAfter(10, NO_RIGHTS, [{ fromYear: 1991, toYear: null, independenceDesire: 10 }]), 10);
});

async function seedFederation(name) {
  const simulationId = await createSimulation(name);
  const [serbia, croatia, macedonia] = [
    await createState(simulationId, 'Srbija', 50000), await createState(simulationId, 'Hrvatska', 40000),
    await createState(simulationId, 'Makedonija', 20000)
  ];
  const federation = await createConfederation(simulationId, 'SFRJ', [serbia, croatia, macedonia]);
  await run('UPDATE simulation_confederation_members SET independence_desire = 80, power_bias = -30 WHERE member_state_id = ?;', [croatia]);
  const world = { simulationId, stateId: croatia, enemies: new Map(), holderByCell: new Map(), relationOf: () => 20 };
  const plan = () => FOREIGN_SUPPORT_HANDLERS['foreign.confederation'].plan(world, { leaveRelation: -20, leaveForKinState: false, contributionPercent: 10 });
  return { simulationId, croatia, macedonia, federation, plan };
}

test('odlazak jedne clanice pokrece drugu koja zeli van, i prije praga odnosa', async () => {
  const { simulationId, croatia, macedonia, plan } = await seedFederation('Lanac otcjepljenja');
  assert.equal((await plan()).actions.some((action) => action.action === 'declare_independence'), false);
  await declareIndependence(simulationId, macedonia);
  const [action] = (await plan()).actions;
  assert.equal(action.action, 'declare_independence');
  assert.match(action.reason, /pogodan trenutak, Makedonija/);
  await run('UPDATE simulation_confederation_members SET independence_desire = 60 WHERE member_state_id = ?;', [croatia]);
  assert.equal((await plan()).actions.some((entry) => entry.action === 'declare_independence'), false);
});

// REQ-SW-786: samo bitka u ratu u kojem je i KF sprecava proglasenje.
test('bitka u ratu bez konfederacije ne sprecava proglasenje, a u njenom ratu sprecava', async () => {
  const { simulationId, croatia, macedonia, federation } = await seedFederation('Bitka');
  const { insertSimulationWar } = await import('../src/repositories/simulationWarRepository.js');
  const { hasActiveBattle } = await import('../src/repositories/cabinet/cabinetLookupRepository.js');
  const rebel = await createState(simulationId, 'Krajina', 1000);
  const fight = async (confederationIn) => {
    const warId = await insertSimulationWar(simulationId, {
      name: `Rat ${confederationIn}`, sideAName: 'A', sideBName: 'B',
      sideAParticipantIds: confederationIn ? [croatia, federation] : [croatia], sideBParticipantIds: [rebel]
    });
    const participants = await all('SELECT id, state_id FROM simulation_war_participants WHERE war_id = ?;', [warId]);
    const idOf = (stateId) => participants.find((row) => Number(row.state_id) === stateId).id;
    await run(`INSERT INTO simulation_battles (simulation_id, war_id, name, status, attacker_participant_id, defender_participant_id,
      attacker_side, attacker_state_id, defender_state_id, attacker_state_name, defender_state_name, target_territory, backline_territory,
      created_turn_number, created_year, created_month)
      VALUES (?, ?, 'Bitka', 'active', ?, ?, 'A', ?, ?, 'A', 'B', 1, 1, 1, 2026, 1);`,
    [simulationId, warId, idOf(croatia), idOf(rebel), croatia, rebel]);
  };
  await fight(false);
  assert.equal(await hasActiveBattle(simulationId, croatia), false);
  await fight(true);
  assert.equal(await hasActiveBattle(simulationId, croatia), true);
  await assert.rejects(declareIndependence(simulationId, croatia), { code: 'active_battle' });
  const declared = await declareIndependence(simulationId, macedonia);
  assert.equal((await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' })).response, 'war');
});
