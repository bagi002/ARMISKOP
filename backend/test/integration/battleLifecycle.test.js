import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addBattleReinforcementRecords,
  all,
  buildWarScenario,
  concludeBattleRecord,
  createStandardBattle,
  executeSimulationNextTurn,
  getBattleDetailRecord,
  getWarDetailRecord,
  removeTemporaryDatabase,
  run,
  stalemateTank,
  strongTank,
  weakTank
} from '../helpers/warBattleTestHarness.js';

async function lastBattleId() {
  return (await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1;'))[0].id;
}

test('bitka rezervise teritoriju i blokira drugu bitku istog poteza', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const snapshot = await createStandardBattle(scenario);

  assert.equal(snapshot.activeBattles.length, 1);
  assert.equal(snapshot.activeBattles[0].targetTerritory, 100);

  const defenderAvailability = snapshot.territoryAvailability.find((entry) => entry.stateId === scenario.defenderStateId);
  assert.equal(defenderAvailability.reserved, 100);
  assert.equal(defenderAvailability.available, 900);

  await assert.rejects(() => createStandardBattle(scenario, { name: 'Druga bitka' }), /hlađenja/);
});

test('sledeci potez izvrsava borbeni krug, nanosi gubitke i pomera front', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  await executeSimulationNextTurn(scenario.simulationId);

  const detail = await getBattleDetailRecord(scenario.simulationId, scenario.warId, await lastBattleId());

  assert.equal(detail.rounds.length, 1);
  assert.equal(detail.battle.roundsPlayed, 1);
  assert.ok(detail.battle.frontPosition > 0, 'napadač sa jačim kopnenim fondom mora napredovati');
  assert.ok(detail.defender.losses.quantity > 0, 'odbrana mora pretrpeti gubitke');
  assert.equal(detail.rounds[0].frontPositionBefore, 0);
  assert.equal(detail.rounds[0].frontPositionAfter, detail.battle.frontPosition);
});

test('ponovljeni krug se ne obradjuje dva puta za isti potez', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);

  const battleId = await lastBattleId();
  const { resolveSingleBattleRound } = await import('../../src/repositories/simulationBattleTurnRepository.js');
  const [battleRow] = await all('SELECT * FROM simulation_battles WHERE id = ?;', [battleId]);
  const simulation = { turnNumber: 1, currentYear: 1950, currentMonth: 4 };

  await resolveSingleBattleRound(battleRow, simulation);
  const [refreshedRow] = await all('SELECT * FROM simulation_battles WHERE id = ?;', [battleId]);

  assert.equal(await resolveSingleBattleRound(refreshedRow, simulation), null);
  assert.equal((await all('SELECT id FROM simulation_battle_rounds WHERE battle_id = ?;', [battleId])).length, 1);
});

test('cooldown dozvoljava novu bitku tek tri poteza posle prethodne', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [stalemateTank], defenderStacks: [stalemateTank] });
  await createStandardBattle(scenario);

  await executeSimulationNextTurn(scenario.simulationId);
  await assert.rejects(() => createStandardBattle(scenario, { name: 'T+1' }), /hlađenja/);

  await executeSimulationNextTurn(scenario.simulationId);
  await assert.rejects(() => createStandardBattle(scenario, { name: 'T+2' }), /hlađenja/);

  await executeSimulationNextTurn(scenario.simulationId);
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

  assert.equal(detail.war.status, 'active');
  assert.equal(detail.war.cooldown.canCreateBattle, true);
  const { frontPosition, targetTerritory, backlineTerritory } = detail.activeBattles[0];
  assert.ok(Number.isInteger(frontPosition) && frontPosition <= targetTerritory && frontPosition >= -backlineTerritory,
    'sreća kruga može pomeriti izjednacen front, ali samo unutar cilja i zaleđa');
  assert.equal(detail.activeBattles[0].roundsPlayed, 3);
});

test('napadac zavrsava bitku tek na 50 procenata ciljane teritorije i teritorija se prenosi', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario, { targetTerritory: 10, backlineTerritory: 10 });

  const battleId = await lastBattleId();

  await assert.rejects(
    () => concludeBattleRecord(scenario.simulationId, scenario.warId, battleId, { role: 'attacker' }),
    /Napadač može završiti bitku/
  );

  await run('UPDATE simulation_battles SET front_position = 6 WHERE id = ?;', [battleId]);
  const detail = await concludeBattleRecord(scenario.simulationId, scenario.warId, battleId, { role: 'attacker' });

  assert.equal(detail.battle.status, 'completed');
  assert.equal(detail.battle.outcome, 'attacker_gain');
  assert.equal(detail.battle.territoryTransfer, 6);

  const [attackerState] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [scenario.attackerStateId]);
  const [defenderState] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [scenario.defenderStateId]);

  assert.equal(Number(attackerState.territories), 1006);
  assert.equal(Number(defenderState.territories), 994);
});

test('odbrana zavrsava bitku kada je front u minusu i teritorija ide odbrani', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario, { targetTerritory: 20, backlineTerritory: 20 });

  const battleId = await lastBattleId();
  await run('UPDATE simulation_battles SET front_position = -4 WHERE id = ?;', [battleId]);

  const detail = await concludeBattleRecord(scenario.simulationId, scenario.warId, battleId, { role: 'defender' });

  assert.equal(detail.battle.outcome, 'defender_gain');
  assert.equal(detail.battle.territoryTransfer, -4);

  const [attackerState] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [scenario.attackerStateId]);
  assert.equal(Number(attackerState.territories), 996);
});

test('pojacanja se dodaju aktivnoj bitci i ne mogu koristiti vec zakljucanu jedinicu', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);

  const battleId = await lastBattleId();
  const reserveGroup = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name) VALUES (?, ?, NULL, 'unit', 'Rezervna brigada');",
    [scenario.simulationId, scenario.attackerForce.armyId]
  );
  await run(
    `
      INSERT INTO simulation_army_weapon_stacks
        (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year)
      VALUES (?, ?, ?, 'Tenk C', 'tanks', 60, 30, 80, 1000, 4, 1950);
    `,
    [scenario.simulationId, scenario.attackerForce.armyId, Number(reserveGroup.lastID)]
  );

  const detail = await addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
    side: 'attacker',
    groupIds: [Number(reserveGroup.lastID)]
  });

  assert.equal(detail.attacker.engagements.length, 2);

  await assert.rejects(
    () =>
      addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
        side: 'attacker',
        groupIds: [scenario.attackerForce.groupId]
      }),
    /već angažovana/
  );
});

test('bitka odbija cilj veci od raspolozive teritorije i strane bez kopnene komponente', async () => {
  const scenario = await buildWarScenario({
    attackerStacks: [strongTank],
    defenderStacks: [{ name: 'Lovac', category: 'aircraft', attack: 200, defense: 60, health: 200, quantity: 2 }],
    territories: 50
  });

  await assert.rejects(
    () => createStandardBattle(scenario, { targetTerritory: 80, backlineTerritory: 80 }),
    /prevazilazi raspoloživih/
  );

  await assert.rejects(
    () => createStandardBattle(scenario, { targetTerritory: 20, backlineTerritory: 20 }),
    /kopneno sredstvo/
  );
});

test.after(removeTemporaryDatabase);
