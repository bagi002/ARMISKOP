import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

// Grupne radnje nad jedinicama i formacijama (REQ-SW-1360, Issue #863).
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord, refillSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { runArmyGroupBatchRecord } = await import('../../src/services/simulationArmyGroupBatchService.js');
const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');

const groupRows = (armyId) => all('SELECT * FROM simulation_army_groups WHERE army_id = ? ORDER BY id;', [armyId]);
const rowOf = async (id) => (await all('SELECT * FROM simulation_army_groups WHERE id = ?;', [id]))[0];

async function setup() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const armyId = Number((await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]))[0].id);
  const add = async (parentGroupId, type, extra = {}) => {
    await createSimulationArmyGroupRecord(simulationId, armyId, {
      parentGroupId, type, name: '', nameIsAuto: true, ...(type === 'unit' ? { unitType: 'infantry', personnel: 100 } : {}), ...extra
    });
    return Number((await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ?;', [armyId]))[0].id);
  };
  const first = await add(null, 'holding');
  const second = await add(null, 'holding');
  const a = [await add(first, 'unit'), await add(first, 'unit')];
  const b = [await add(second, 'unit'), await add(second, 'unit')];
  const reserveId = Number((await groupRows(armyId)).find((row) => Number(row.is_default) === 1).id);
  const batch = (payload) => runArmyGroupBatchRecord(simulationId, armyId, payload);
  return { simulationId, armyId, stateId, first, second, a, b, reserveId, add, batch };
}

async function addWeapons({ simulationId, armyId, reserveId }, name, quantity, attack = 5, category = 'small_arms') {
  await run(`INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year, purchase_month)
    VALUES (?, ?, ?, ?, ?, ?, 2, 10, 100, ?, 2030, 1);`, [simulationId, armyId, reserveId, name, category, attack, quantity]);
}

test('zamjena dvije jedinice izmedju brigada je jedna radnja i nazivi ostaju bez rupa', async () => {
  const { first, second, a, b, batch } = await setup();
  const army = await batch({ action: 'move', moves: [{ groupId: a[1], parentGroupId: second }, { groupId: b[0], parentGroupId: first }] });
  assert.equal(army.batch.applied, 2);
  assert.equal(Number((await rowOf(a[1])).parent_group_id), second);
  assert.equal(Number((await rowOf(b[0])).parent_group_id), first);
  for (const holdingId of [first, second]) {
    const ordinals = army.groups.filter((group) => group.parentGroupId === holdingId).map((group) => group.nameOrdinal).sort();
    assert.deepEqual(ordinals, [1, 2]);
  }
});

test('greska u jednoj stavci ponistava cijelo premjestanje', async () => {
  const { first, a, b, armyId, batch } = await setup();
  const before = await groupRows(armyId);
  await assert.rejects(() => batch({ action: 'move', moves: [{ groupId: b[0], parentGroupId: first }, { groupId: b[1], parentGroupId: a[0] }] }), /tipa holding/);
  assert.deepEqual(await groupRows(armyId), before);
});

test('nova formacija prima izbor, a formacija koja ostane prazna se uklanja samo na zahtjev', async () => {
  const { first, second, a, b, batch } = await setup();
  const kept = await batch({ action: 'createFormation', groupIds: a, parentGroupId: null });
  assert.ok(await rowOf(first), 'prazna brigada ostaje bez izricitog zahtjeva');
  assert.ok(a.every((id) => kept.groups.find((group) => group.id === id).parentGroupId === kept.batch.formationId));

  const army = await batch({ action: 'createFormation', groupIds: b, parentGroupId: null, name: 'Garda', removeEmptied: true });
  assert.equal(army.groups.find((group) => group.id === army.batch.formationId).name, 'Garda');
  assert.equal(army.batch.removed.length, 1);
  assert.equal(await rowOf(second), undefined);
});

test('od dvije brigade nastaje divizija sa pravim nivoom u nazivu', async () => {
  const { first, second, batch } = await setup();
  const army = await batch({ action: 'createFormation', groupIds: [first, second], parentGroupId: null, removeEmptied: true });
  const division = army.groups.find((group) => group.id === army.batch.formationId);
  assert.match(division.name, /divizija/i);
  assert.equal(division.nameOrdinal, 1);
  assert.deepEqual(army.groups.filter((group) => group.parentGroupId === division.id).map((group) => group.id), [first, second]);
});

test('nova formacija bez zadatog mjesta ostaje pod istim vidom, uz dosadasnju brigadu', async () => {
  const { armyId, add, batch } = await setup();
  const branch = (await groupRows(armyId)).find((row) => row.branch_kind === 'ground')?.id ?? await add(null, 'holding', { branchKind: 'ground', name: 'KoV', nameIsAuto: false });
  const brigade = await add(Number(branch), 'holding');
  const units = [await add(brigade, 'unit'), await add(brigade, 'unit'), await add(brigade, 'unit')];
  const sibling = await batch({ action: 'createFormation', groupIds: units.slice(0, 2) });
  const siblingId = sibling.batch.formationId;
  assert.equal(Number((await rowOf(siblingId)).parent_group_id), Number(branch), 'nova brigada nije ispod stare');
  const division = await batch({ action: 'createFormation', groupIds: [brigade, siblingId] });
  assert.equal(Number((await rowOf(division.batch.formationId)).parent_group_id), Number(branch));
  assert.match((await rowOf(division.batch.formationId)).name, /divizija/i);
});

test('popuna i modernizacija idu na sve izabrane jedinice', async () => {
  const context = await setup();
  const { a, batch } = context;
  await addWeapons(context, 'Puska', 150, 3);
  const refilled = await batch({ action: 'refill', groupIds: a });
  assert.equal(refilled.batch.applied, 150);
  assert.deepEqual(a.map((id) => refilled.groups.find((group) => group.id === id).totalWeaponCount), [100, 50]);
  // Komadi u prelazu iz Rezerve se ne modernizuju dok ne stignu.
  await run('UPDATE simulation_army_weapon_stacks SET transit_kind = NULL WHERE army_id = ?;', [context.armyId]);
  await addWeapons(context, 'Jaca puska', 100, 9);
  const upgraded = await batch({ action: 'upgrade', groupIds: [a[0]] });
  assert.equal(upgraded.batch.applied, 100);
});

// Issue #1018 (REQ-SW-1431): dugme kategorije na Pregledu ne dira ostalu Rezervu.
test('popuna jedne kategorije uzima iz Rezerve samo nju', async () => {
  const context = await setup();
  const { simulationId, armyId, first, a } = context;
  await addWeapons(context, 'Puska', 200);
  await addWeapons(context, 'Transporter', 4, 5, 'armored_vehicles');
  const count = (army, id) => army.groups.find((group) => group.id === id);
  const rifles = await refillSimulationArmyGroupRecord(simulationId, armyId, first, { category: 'small_arms' });
  assert.deepEqual(a.map((id) => [count(rifles, id).smallArmsCount, count(rifles, id).armoredVehicleCount]), [[100, 0], [100, 0]]);
  const vehicles = await refillSimulationArmyGroupRecord(simulationId, armyId, first, { category: 'armored_vehicles' });
  assert.deepEqual(a.map((id) => count(vehicles, id).armoredVehicleCount), [2, 2]);
  await assert.rejects(() => refillSimulationArmyGroupRecord(simulationId, armyId, first, { category: 'praćka' }), /Kategorija naoružanja je neispravna/);
});

test('rang i automatska popuna vaze za jedinice ispod izabrane formacije', async () => {
  const { first, a, b, batch } = await setup();
  await batch({ action: 'elite', groupIds: [first], eliteLevel: 3 });
  await batch({ action: 'autoRefill', groupIds: [first, b[0]], enabled: true });
  assert.deepEqual(await Promise.all(a.map(async (id) => Number((await rowOf(id)).elite_level))), [3, 3]);
  assert.equal(Number((await rowOf(b[0])).elite_level), 1);
  assert.deepEqual(await Promise.all([...a, ...b].map(async (id) => Number((await rowOf(id)).auto_refill))), [1, 1, 1, 0]);
});

test('rezervni sastav: ulaze aktivne jedinice, a aktiviraju se samo nosioci iz izbora', async () => {
  const { first, second, a, b, batch } = await setup();
  const entered = await batch({ action: 'formation', groupIds: [first], formationAction: 'reserve' });
  assert.equal(entered.batch.applied, 2);
  await run("UPDATE simulation_army_groups SET formation_status = 'reserve', formation_ready_turn = NULL WHERE id IN (?, ?);", a);
  const activated = await batch({ action: 'formation', groupIds: [a[0], b[0]], formationAction: 'activate' });
  assert.equal(activated.batch.applied, 1);
  assert.equal((await rowOf(a[0])).formation_status, 'leaving');
  assert.equal((await rowOf(a[1])).formation_status, 'reserve');
  await assert.rejects(() => batch({ action: 'formation', groupIds: [second], formationAction: 'activate' }), /nema rezervnog sastava/);
});

test('neispravan zahtjev i Rezerva se odbijaju', async () => {
  const { a, reserveId, first, batch } = await setup();
  await assert.rejects(() => batch({ action: 'nepoznato', groupIds: a }), /Nepoznata grupna radnja/);
  await assert.rejects(() => batch({ action: 'function Object() { [native code] }', groupIds: a }), /Nepoznata grupna radnja/);
  await assert.rejects(() => batch({ action: 'refill', groupIds: [] }), /bar jednu/);
  await assert.rejects(() => batch({ action: 'refill', groupIds: [a[0], a[0]] }), /više puta/);
  await assert.rejects(() => batch({ action: 'refill', groupIds: [999999] }), /nije pronađena/);
  await assert.rejects(() => batch({ action: 'elite', groupIds: a, eliteLevel: 9 }), /od 1 do 4/);
  await assert.rejects(() => batch({ action: 'move', moves: [{ groupId: reserveId, parentGroupId: first }] }), /Rezerva/);
  await assert.rejects(() => batch({ action: 'refill', groupIds: [reserveId] }), /Rezerva je izvor/);
});

test('u SP i MP grupnu radnju izdaje samo vlasnik vojske', async () => {
  const { simulationId, armyId, stateId } = await setup();
  const [owner] = await all('SELECT id FROM simulation_players WHERE simulation_id = ?;', [simulationId]);
  await run('INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, ?, ?, 8), (?, ?, ?, 9);', [simulationId, 'Vlasnik', '#111111', simulationId, 'Drugi', '#222222']);
  const players = await all('SELECT id FROM simulation_players WHERE simulation_id = ? ORDER BY id DESC LIMIT 2;', [simulationId]);
  assert.ok(owner === undefined || owner.id);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [players[1].id, stateId]);
  const ask = (player) => authorizeMultiplayerRequest({ method: 'POST', path: `/armies/${armyId}/groups/batch`, simulationId, player, body: {} });
  assert.equal(await ask({ id: Number(players[1].id) }), null);
  assert.ok(await ask({ id: Number(players[0].id) }));
});
