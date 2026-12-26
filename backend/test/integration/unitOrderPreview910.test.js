import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { arrangeUnitOrders, resolveOrderContext } from '../../../frontend/src/utils/mapOrderLocks.js';
import { describeForces, describeOrderPreview, formatTurns, resolveOwnForce, resolveTargetForce } from '../../../frontend/src/utils/orderPreviewUi.js';
import { resolveMapPickOptions } from '../../../frontend/src/utils/mapScreenUi.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { issueGroupOrderRecord } = await import('../../src/services/movement/movementActionService.js');
const { previewGroupOrder } = await import('../../src/services/movement/orderPreviewService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');

async function setupUnit(unitType) {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const armyId = Number((await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId })).id);
  await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType, personnel: 100 });
  const [unit] = await all("SELECT id FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0;", [armyId]);
  const record = await getSimulationMapRecord(simulationId);
  return { simulationId, stateId, armyId, unitId: Number(unit.id), record };
}

const stored = async (id) => (await all('SELECT map_cell, map_order, move_progress FROM simulation_army_groups WHERE id = ?;', [id]))[0];

test('trajanje puta je isto kao u obračunu, a pregled ništa ne upisuje', async () => {
  const s = await setupUnit('motorized');
  const start = s.record.units.find((unit) => unit.id === s.unitId).cell;
  const own = s.record.map.landCells.filter((cell, local) => Number(s.record.map.holders[local]) === s.stateId);
  const before = await stored(s.unitId);
  const tried = [];
  for (const cell of [own[0], own.at(-1), own[Math.floor(own.length / 2)]]) {
    if (cell !== start) tried.push({ cell, ...(await previewGroupOrder(s.simulationId, s.armyId, s.unitId, { type: 'move', targetCell: String(cell) })) });
  }
  assert.deepEqual(await stored(s.unitId), before);
  const { cell, turns } = tried.sort((left, right) => right.turns - left.turns)[0];
  assert.ok(turns >= 1);
  await issueGroupOrderRecord(s.simulationId, s.armyId, s.unitId, { type: 'move', targetCell: cell });
  let spent = 0;
  while (Number((await stored(s.unitId)).map_cell) !== cell && spent < 60) {
    await executeSimulationNextTurn(s.simulationId);
    spent += 1;
  }
  assert.equal(spent, turns);
});

test('nedozvoljen cilj vraća isti razlog kao naređenje, a rezervni sastav ide duplo duže', async () => {
  const s = await setupUnit('infantry');
  const foreign = s.record.map.landCells.find((cell, local) => Number(s.record.map.holders[local]) !== s.stateId);
  const payload = { type: 'move', targetCell: foreign };
  const reason = await issueGroupOrderRecord(s.simulationId, s.armyId, s.unitId, payload).then(() => null, (error) => error.message);
  await assert.rejects(previewGroupOrder(s.simulationId, s.armyId, s.unitId, payload), { message: reason });
  const start = s.record.units.find((unit) => unit.id === s.unitId).cell;
  const city = s.record.cities.find((entry) => entry.stateId === s.stateId && entry.cell !== start);
  const active = await previewGroupOrder(s.simulationId, s.armyId, s.unitId, { type: 'garrison', targetCityId: city.id });
  await run("UPDATE simulation_army_groups SET formation_status = 'reserve' WHERE id = ?;", [s.unitId]);
  const reserve = await previewGroupOrder(s.simulationId, s.armyId, s.unitId, { type: 'garrison', targetCityId: city.id });
  assert.ok(reserve.turns >= active.turns && reserve.turns <= active.turns * 2);
});

const unit = (id, stateId, extra = {}) => ({ id, stateId, armyId: stateId, type: 'unit', parentId: null, cell: id, points: 100, zone: 'active', order: null, hasEnemies: true, ...extra });
const context = (nodes, extra = {}) => resolveOrderContext({ nodes, highlightIds: new Set([1]), commandable: [nodes[0]], ...extra });

test('glavne naredbe su prve, a nemoguća ostaje zaključana sa razlogom', () => {
  const ground = arrangeUnitOrders({ ...context([unit(1, 1)], { battles: [{ id: 5 }] }) });
  assert.deepEqual(ground.primary.map(({ type, shortcut, lock }) => [type, shortcut, lock]), [['move', 'k', null], ['attack', 'n', null], ['garrison', 'g', null]]);
  assert.deepEqual(ground.secondary.map(({ type }) => type), ['hold', 'join_battle', 'retreat', 'patrol']);
  assert.match(ground.cancelLock, /nemaju naređenje/);

  const peace = arrangeUnitOrders(context([unit(1, 1, { hasEnemies: false, order: { type: 'move' } })]));
  assert.match(peace.primary[1].lock, /nije u ratu/);
  assert.match(peace.secondary.find(({ type }) => type === 'join_battle').lock, /Nema bitke/);
  assert.equal(peace.cancelLock, null);
  const guerrilla = context([unit(1, 1, { hasEnemies: false }), unit(2, 2, { isGuerrilla: true })]);
  assert.equal(guerrilla.hasAttackTarget, true, 'uočena gerila se napada i bez rata');

  const reserve = arrangeUnitOrders({ isReserveOnly: true });
  assert.deepEqual(reserve.primary.map(({ label, lock }) => [label, Boolean(lock)]), [['Kreni', true], ['Napadni', true], ['Premjesti u grad', false]]);
  assert.deepEqual(reserve.secondary, []);
  const air = arrangeUnitOrders({ isAirOnly: true, hasAir: true });
  assert.deepEqual(air.primary.map(({ label }) => label), ['Premjesti u bazu', 'Uključi u bitku']);
  assert.equal(arrangeUnitOrders({ hasAir: true }).secondary.at(-1).label, 'Rebaziraj avijaciju');
  const forced = arrangeUnitOrders(context([unit(1, 1, { order: { type: 'retreat', forced: true } })]));
  assert.ok([...forced.primary, ...forced.secondary].every(({ lock }) => /Prinudno/.test(lock)));
});

test('odnos snaga uzima samo jedinice koje karta pokazuje', () => {
  const nodes = [unit(1, 1, { points: 280 }), unit(2, 2, { cell: 9, points: 150 }), unit(3, 2, { cell: 9, points: 50 }), unit(4, 1, { points: 999, zone: 'formation' })];
  const own = resolveOwnForce(nodes, new Set([1, 4]), [nodes[0]]);
  assert.equal(own, 280);
  assert.equal(resolveTargetForce(nodes, { kind: 'state', cell: 9 }, new Set([1])), 200);
  assert.equal(resolveTargetForce(nodes, { kind: 'unit', unitId: 2, memberIds: [2] }, new Set([1])), 150);
  assert.equal(resolveTargetForce(nodes, { kind: 'city', city: { cell: 7 } }, new Set([1])), null);
  assert.equal(describeForces(280, 200), 'naša snaga 1,4 prema 1');
  assert.equal(describeForces(100, 250), 'naša snaga 1 prema 2,5');
  assert.equal(describeOrderPreview({ type: 'attack', preview: { turns: 2, noPath: 0 }, own: 280, enemy: null }), '2 poteza · snaga protivnika nije poznata');
  assert.equal(describeOrderPreview({ type: 'move', preview: { turns: 1, noPath: 0 }, own: 280, enemy: 5 }), '1 potez');
  assert.deepEqual([1, 2, 5, 11, 21].map(formatTurns), ['1 potez', '2 poteza', '5 poteza', '11 poteza', '21 potez']);
});

test('karta ne odaje poene formacije, a pogodak prati ćeliju samo dok se bira cilj', async () => {
  const s = await setupUnit('infantry');
  const [node] = s.record.units.filter((entry) => entry.id === s.unitId);
  assert.equal(typeof node.points, 'number');
  assert.equal(node.hasEnemies, false);
  assert.ok(s.record.units.filter((entry) => entry.type !== 'unit').every((entry) => entry.points === null));
  assert.equal(resolveMapPickOptions({ pending: { type: 'move' } }, {}).byCell, true);
  assert.equal(resolveMapPickOptions({ pending: null }, {}).byCell, false);
});
