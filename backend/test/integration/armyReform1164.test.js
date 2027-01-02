import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { insertSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { defaultDefenseParams } = await import('../../../shared/military/index.js');
const { loadDefenseWorld } = await import('../../src/repositories/defense/defenseWorldRepository.js');
const { saveMandateOptionRow } = await import('../../src/repositories/government/mandateRepository.js');
const { disbandArmyUnit, findReformTurn, saveReformTurn } = await import('../../src/repositories/defense/armyReformRepository.js');
const { planDefenseReform } = await import('../../src/services/defense/armyReformService.js');
const { executeReform } = await import('../../src/services/defense/armyReformExecutor.js');
const { enableLaterDefenseOptions } = await import('../../src/services/defense/defenseAiBootstrapService.js');
const { applyReformState } = await import('../../src/services/defense/armyOrganizationService.js');
const { loadGeneralContext } = await import('../../src/services/general/generalPlanService.js');
const { createGeneralReport } = await import('../../src/services/general/generalReport.js');
const { createWarRecord } = await import('../../src/services/simulationWarService.js');

test.after(removeTemporaryDatabase);

const PARAMS = defaultDefenseParams('defense.reform');
const rifle = (quantity) => ({ name: 'Puška', category: 'small_arms', attack: 10, defense: 10, health: 10, quantity });
const oldGun = (quantity) => ({ name: 'Stari top', category: 'artillery', attack: 100, defense: 50, health: 50, quantity });

async function addReserve(simulationId, armyId, stacks) {
  const group = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name, is_default) VALUES (?, ?, 'unit', 'Rezerva', 1);", [simulationId, armyId]
  );
  for (const stack of stacks) {
    await run(
      `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1000, ?, 1950);`,
      [simulationId, armyId, group.lastID, stack.name, stack.category, stack.attack, stack.defense, stack.health, stack.quantity]
    );
  }
  return Number(group.lastID);
}

async function world() {
  const simulationId = await createSimulation(`Reforma ${Math.random()}`);
  const seller = await createState(simulationId, 'Prodavac', 200);
  const buyer = await createState(simulationId, 'Kupac', 200);
  await insertSimulationMap({
    simulationId, seed: 'reforma', generatorVersion: 'hex-v1', cellKm2: 100, cols: 4, rows: 1, landCells: [0, 1, 2, 3],
    holders: [seller, seller, buyer, buyer], officials: [seller, seller, buyer, buyer], anchors: {}
  });
  return { simulationId, seller, buyer };
}

const personnelOf = async (stateId) => Number((await all(
  'SELECT COALESCE(SUM(g.personnel), 0) AS total FROM simulation_army_groups g JOIN simulation_armies a ON a.id = g.army_id WHERE a.state_id = ?;', [stateId]
))[0].total);

test('rasformirana jedinica ostavlja svo naoružanje u Rezervi, a ljudi izlaze iz vojske (REQ-SW-1532)', async () => {
  const { simulationId, seller } = await world();
  const { armyId, groupId } = await createArmyWithUnit(simulationId, seller, 'Vojska', 'Prvi bataljon', [rifle(300), oldGun(4)]);
  await run("UPDATE simulation_army_groups SET unit_type = 'artillery', personnel = 300, map_cell = 0 WHERE id = ?;", [groupId]);
  const reserveId = await addReserve(simulationId, armyId, []);
  await disbandArmyUnit(simulationId, armyId, groupId);
  assert.deepEqual(await all('SELECT id FROM simulation_army_groups WHERE id = ?;', [groupId]), []);
  const stacks = await all('SELECT category, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ? GROUP BY category ORDER BY category;', [reserveId]);
  assert.deepEqual(stacks.map((row) => [row.category, Number(row.quantity)]), [['artillery', 4], ['small_arms', 300]]);
  assert.equal(await personnelOf(seller), 0);
  await assert.rejects(() => disbandArmyUnit(simulationId, armyId, reserveId), /više ne postoji/);
});

test('zastarjelo oružje iz Rezerve prelazi AI državi kojoj treba, a novac samo mijenja vlasnika (REQ-SW-1534)', async () => {
  const { simulationId, seller, buyer } = await world();
  const own = await createArmyWithUnit(simulationId, seller, 'Vojska prodavca', 'Bataljon', [rifle(100)]);
  const other = await createArmyWithUnit(simulationId, buyer, 'Vojska kupca', 'Artiljerija', [rifle(400)]);
  await run("UPDATE simulation_army_groups SET unit_type = 'artillery', personnel = 400, map_cell = 2 WHERE id = ?;", [other.groupId]);
  const reserveId = await addReserve(simulationId, own.armyId, [oldGun(10)]);
  await addReserve(simulationId, other.armyId, []);
  await setRelationValue(simulationId, seller, buyer, 30, 0);
  const [stack] = await all('SELECT id FROM simulation_army_weapon_stacks WHERE group_id = ?;', [reserveId]);
  const budget = async () => Number((await all('SELECT SUM(starting_budget) AS total FROM simulation_states WHERE simulation_id = ?;', [simulationId]))[0].total);
  const before = await budget();
  const report = createGeneralReport(0);
  const sale = { kind: 'sell', armyId: own.armyId, stackId: stack.id, quantity: 6, buyerArmyId: other.armyId, factorPercent: 90, reason: 'Prodaja' };
  await executeReform({ simulationId, plan: { actions: [sale], reformTurns: [{ armyId: own.armyId, turnNumber: 3 }] }, report });
  assert.deepEqual(report.skipped, []);
  assert.equal(await findReformTurn(own.armyId), 3);
  const guns = await all("SELECT army_id, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND category = 'artillery' GROUP BY army_id;", [simulationId]);
  assert.deepEqual(Object.fromEntries(guns.map((row) => [row.army_id, Number(row.quantity)])), { [own.armyId]: 4, [other.armyId]: 6 });
  assert.ok(Math.abs((await budget()) - before) < 0.01);
});

test('u miru bez ponuda na marketu izvještaj objašnjava stanje, a ništa se ne prodaje ni rasformira', async () => {
  const { simulationId, seller } = await world();
  const { armyId, groupId } = await createArmyWithUnit(simulationId, seller, 'Vojska', 'Bataljon', [rifle(600)]);
  await run("UPDATE simulation_army_groups SET unit_type = 'infantry', personnel = 600, map_cell = 0 WHERE id = ?;", [groupId]);
  await addReserve(simulationId, armyId, [oldGun(3)]);
  const plan = await planDefenseReform(await loadDefenseWorld(simulationId, seller), PARAMS);
  assert.deepEqual(plan.actions, []);
  assert.deepEqual(plan.skipped, []);
  assert.match(plan.notes[0], /popuna svih jedinica košta/);
});

test('u ratu se vojska ne reformiše i generali odmah ponovo prave jedinice', async () => {
  const { simulationId, seller, buyer } = await world();
  const { armyId } = await createArmyWithUnit(simulationId, seller, 'Vojska', 'Bataljon', [rifle(100)]);
  await saveReformTurn(armyId, 0);
  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [seller], sideBParticipantIds: [buyer]
  });
  const plan = await planDefenseReform(await loadDefenseWorld(simulationId, seller), PARAMS);
  assert.deepEqual(plan.actions, []);
  assert.match(plan.skipped[0], /u ratu/);
  await executeReform({ simulationId, plan, report: createGeneralReport(0) });
  assert.equal(await findReformTurn(armyId), null);
});

test('čekanje i organizacija po dobu važe samo dok je reforma uključena', async () => {
  const { simulationId, seller } = await world();
  const { armyId } = await createArmyWithUnit(simulationId, seller, 'Vojska', 'Bataljon', [rifle(100)]);
  await saveReformTurn(armyId, 0);
  const plain = await applyReformState({}, { simulationId, stateId: seller, armyId });
  assert.deepEqual(plain, {});
  await saveMandateOptionRow({ simulationId, stateId: seller, post: 'defense', optionKey: 'defense.reform', enabled: true, params: PARAMS, turnNumber: 0 });
  const { army } = await loadGeneralContext(simulationId, armyId, seller);
  assert.equal(army.reformHold, true);
  assert.match(army.organization.label, /masovna/);
  await run('UPDATE simulations SET turn_number = 4 WHERE id = ?;', [simulationId]);
  assert.equal((await applyReformState({}, { simulationId, stateId: seller, armyId })).reformHold, false);
});

test('AI država iz postojeće partije dobija reformu jednom, a isključena ostaje isključena', async () => {
  const { simulationId, seller, buyer } = await world();
  const enable = (stateId, optionKey, enabled = true) => saveMandateOptionRow({
    simulationId, stateId, post: 'defense', optionKey, enabled, params: defaultDefenseParams(optionKey), turnNumber: 0
  });
  await enable(seller, 'defense.armyBudgets');
  await enable(buyer, 'defense.armyBudgets');
  await enable(buyer, 'defense.reform', false);
  const player = await createState(simulationId, 'Igrač', 100);
  await enable(player, 'defense.armyBudgets');
  await enableLaterDefenseOptions(simulationId, new Set([seller, buyer]), 1);
  const rows = await all("SELECT state_id, enabled FROM simulation_mandates WHERE simulation_id = ? AND option_key = 'defense.reform' ORDER BY state_id;", [simulationId]);
  assert.deepEqual(rows.map((row) => [Number(row.state_id), Number(row.enabled)]), [[seller, 1], [buyer, 0]]);
});
