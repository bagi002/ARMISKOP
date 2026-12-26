import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all,
  buildWarScenario,
  createArmyWithUnit,
  createState,
  executeSimulationNextTurn,
  run,
  strongTank,
  weakTank
} from '../helpers/warBattleTestHarness.js';

const { createUnResolutionRecord, voteUnResolutionRecord } = await import('../../src/services/simulationUnService.js');
const { addWarParticipants } = await import('../../src/repositories/simulationWarParticipantRepository.js');
const { sellSimulationArmyWeaponStackRecord } = await import('../../src/services/simulationArmyWeaponSaleService.js');
const { createSimulationStateBudgetTransfer } = await import('../../src/repositories/simulationStateBudgetTransferRepository.js');
const { resolveAidInstallment } = await import('../../../shared/un/unMeasureCatalog.js');
const { resolveWeaponSaleQuote } = await import('../../../shared/weapons/weaponSalePolicy.js');

async function unScenario() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const thirdStateId = await createState(scenario.simulationId, 'Treca', 500);
  const thirdForce = await createArmyWithUnit(scenario.simulationId, thirdStateId, 'Treca armija', 'Treca brigada', []);
  for (const stateId of [scenario.attackerStateId, scenario.defenderStateId, thirdStateId]) {
    await run('INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);', [
      scenario.simulationId,
      stateId
    ]);
  }
  return { ...scenario, thirdStateId, thirdForce };
}

async function adoptMeasure(scenario, measureType, measure) {
  await createUnResolutionRecord(scenario.simulationId, {
    title: `Mera ${measureType}`,
    description: 'Test mere',
    proposerStateId: scenario.attackerStateId,
    measures: [{ measureType, ...measure }]
  });
  const [row] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [
    scenario.simulationId
  ]);
  await voteUnResolutionRecord(scenario.simulationId, row.id, { voterStateId: scenario.defenderStateId, vote: 'yes' });
  const [measureRow] = await all('SELECT * FROM simulation_un_resolution_measures WHERE resolution_id = ?;', [row.id]);
  return measureRow;
}

async function budgetOf(stateId) {
  const [row] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  return Number(row.starting_budget);
}

async function firstStackId(armyId) {
  const [row] = await all('SELECT id FROM simulation_army_weapon_stacks WHERE army_id = ? ORDER BY id ASC LIMIT 1;', [armyId]);
  return Number(row.id);
}

test('obaveza ulaska u rat: usvajanjem clanica ulazi u rat na zadatu stranu', async () => {
  const scenario = await unScenario();
  const measure = await adoptMeasure(scenario, 'war_entry', { stateIds: [scenario.thirdStateId], warId: scenario.warId, warSide: 'A' });
  const [participant] = await all("SELECT side FROM simulation_war_participants WHERE war_id = ? AND state_id = ? AND status = 'active';", [
    scenario.warId,
    scenario.thirdStateId
  ]);
  assert.equal(participant.side, 'A');
  assert.equal(JSON.parse(measure.result)[0].outcome, 'joined');
});

test('zabrana ulaska u rat blokira pristupanje ratu', async () => {
  const scenario = await unScenario();
  await adoptMeasure(scenario, 'war_neutrality', { stateIds: [scenario.thirdStateId], warId: scenario.warId });
  await assert.rejects(
    () => addWarParticipants(scenario.simulationId, scenario.warId, { side: 'B', participantIds: [scenario.thirdStateId], expectedVersion: null }),
    /zabranjuje ulazak/
  );
});

test('ekonomska pomoc se isplacuje iz UN trezora u ratama, a bez sredstava se odlaze', async () => {
  const scenario = await unScenario();
  const [organization] = await all('SELECT un_state_id FROM simulation_un_organizations WHERE simulation_id = ?;', [scenario.simulationId]);
  await run('UPDATE simulation_states SET starting_budget = 1000 WHERE id = ?;', [organization.un_state_id]);
  const measure = await adoptMeasure(scenario, 'economic_aid', { stateIds: [scenario.thirdStateId], amountPerState: 300, installmentCount: 2 });

  await executeSimulationNextTurn(scenario.simulationId);
  assert.equal(await budgetOf(organization.un_state_id), 850);
  await run('UPDATE simulation_states SET starting_budget = 0 WHERE id = ?;', [organization.un_state_id]);
  await executeSimulationNextTurn(scenario.simulationId);
  const [row] = await all('SELECT * FROM simulation_un_resolution_measures WHERE id = ?;', [measure.id]);
  assert.deepEqual([Number(row.paid_installments), Number(row.paid_amount), Number(row.deferred_turns)], [1, 150, 1]);
});

test('prodaja trecoj strani donosi 80% trzisne cene, a drugoj drzavi dogovoreni procenat', async () => {
  const scenario = await unScenario();
  const defenderStackId = await firstStackId(scenario.defenderForce.armyId);
  await sellSimulationArmyWeaponStackRecord(scenario.simulationId, scenario.defenderForce.armyId, defenderStackId, {
    buyerType: 'third_party',
    quantity: 2
  });
  assert.equal(await budgetOf(scenario.defenderStateId), 1000000 + 2 * 5160);

  const attackerStackId = await firstStackId(scenario.attackerForce.armyId);
  await sellSimulationArmyWeaponStackRecord(scenario.simulationId, scenario.attackerForce.armyId, attackerStackId, {
    buyerType: 'state',
    quantity: 3,
    factorPercent: 110,
    buyerArmyId: scenario.thirdForce.armyId
  });
  assert.equal(await budgetOf(scenario.attackerStateId), 1000000 + 3 * 22110);
  assert.equal(await budgetOf(scenario.thirdStateId), 1000000 - 3 * 22110);
  const [bought] = await all('SELECT name, quantity FROM simulation_army_weapon_stacks WHERE army_id = ?;', [scenario.thirdForce.armyId]);
  assert.deepEqual([bought.name, Number(bought.quantity)], ['Tenk A', 3]);

  await assert.rejects(
    () => sellSimulationArmyWeaponStackRecord(scenario.simulationId, scenario.attackerForce.armyId, attackerStackId, {
      buyerType: 'state', quantity: 1, factorPercent: 120, buyerArmyId: scenario.thirdForce.armyId
    }),
    /80 do 110/
  );
});

test('embargo na trgovinu oruzjem i finansijske sankcije blokiraju prodaju i transfere', async () => {
  const scenario = await unScenario();
  await adoptMeasure(scenario, 'arms_trade_embargo', { stateIds: [scenario.thirdStateId] });
  const attackerStackId = await firstStackId(scenario.attackerForce.armyId);
  await assert.rejects(
    () => sellSimulationArmyWeaponStackRecord(scenario.simulationId, scenario.attackerForce.armyId, attackerStackId, {
      buyerType: 'state', quantity: 1, factorPercent: 100, buyerArmyId: scenario.thirdForce.armyId
    }),
    /embargom/
  );

  await adoptMeasure(scenario, 'financial_sanctions', { stateIds: [scenario.thirdStateId] });
  await assert.rejects(
    () => createSimulationStateBudgetTransfer(scenario.simulationId, {
      fromStateId: scenario.attackerStateId, toStateId: scenario.thirdStateId, amount: 100, mode: 'grant'
    }),
    /sankcijama/
  );
});

test('zajednicka pravila: rate pomoci i cena prodaje', () => {
  assert.deepEqual([0, 1, 2].map((paid) => resolveAidInstallment(100, 3, paid)), [33.33, 33.33, 33.34]);
  assert.equal(resolveAidInstallment(100, 3, 3), 0);
  assert.deepEqual(resolveWeaponSaleQuote(6450, 2, 80), { marketUnitPrice: 6450, factorPercent: 80, unitPrice: 5160, total: 10320 });
});
