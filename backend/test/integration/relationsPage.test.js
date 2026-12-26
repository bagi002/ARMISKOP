import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildFilterOptions, buildRelationRows, resolveSelectedRow, selectRelationRows } from '../../../frontend/src/utils/relationsUi.js';
import { buildAttention, buildPairHistory, groupDecisions } from '../../../frontend/src/utils/relationsBriefUi.js';

// Kartica Odnosi: potpuni podaci, privatnost i pravila prikaza (REQ-SW-680).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-relations-page-')), 'rp.sqlite');

const { initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { getStateRelationsRecord } = await import('../../src/services/diplomacy/diplomacyReadService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { applyDiplomacyEvent } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { insertPendingDecision } = await import('../../src/repositories/government/pendingDecisionRepository.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
await initializeDatabase();

async function setup() {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const byName = (name) => Number(simulation.states.find((state) => state.name === name).id);
  const [member, sibling, parent] = [byName('NR Srbija'), byName('NR Hrvatska'), byName('FNR Jugoslavija')];
  const others = simulation.states.map((state) => Number(state.id)).filter((state) => ![member, sibling, parent].includes(state));
  const player = { id: simulation.players[0].id };
  await run('UPDATE simulation_states SET player_id = NULL WHERE simulation_id = ?;', [id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player.id, member]);
  const read = async (viewer = player) => getStateRelationsRecord(id, member, { player: viewer });
  const known = (await read()).relations.map((entry) => entry.stateId);
  return { id, member, sibling, parent, player, read, others: others.filter((state) => known.includes(state)) };
}

test('ratovi, rat preko konfederacije i veze konfederacije stizu uz red drzave', async () => {
  const game = await setup();
  const [enemy, parentEnemy] = game.others;
  const war = (name, a, b) => insertSimulationWar(game.id, { name, sideAName: 'A', sideBName: 'B', sideAParticipantIds: [a], sideBParticipantIds: [b] });
  await war('Moj rat', game.member, enemy);
  await war('Rat KF', game.parent, parentEnemy);
  const record = await game.read();
  const row = (id) => record.relations.find((entry) => entry.stateId === id);
  assert.equal(row(enemy).warIds.length, 1);
  assert.equal(row(parentEnemy).confederationWarIds.length, 1);
  assert.equal(row(parentEnemy).warIds.length, 0);
  assert.equal(row(game.parent).confederationLink, 'parent');
  assert.equal(row(game.sibling).confederationLink, 'sibling');
  assert.equal(record.wars[0].name, 'Moj rat');
});

test('aktivni sporazumi nisu odsjeceni, a cest dogadjaj ne brise istoriju drugog para', async () => {
  const game = await setup();
  const [busy, quiet] = game.others;
  for (let index = 0; index < 35; index += 1) {
    await insertTreaty(game.id, { kind: 'trade', stateAId: game.member, stateBId: busy, startTurn: 0, endTurn: 20 });
  }
  await applyDiplomacyEvent(game.id, { kind: 'grant', stateAId: quiet, stateBId: game.member, turn: 0, relationDelta: 5 });
  for (let index = 0; index < 60; index += 1) {
    await applyDiplomacyEvent(game.id, { kind: 'contract_fulfilled', stateAId: busy, stateBId: game.member, turn: 0 });
  }
  const record = await game.read();
  assert.equal(record.treaties.filter((treaty) => treaty.status === 'active').length, 35);
  assert.equal(record.pairEvents.filter((event) => event.stateAId === quiet).length, 1);
  assert.equal(record.pairEvents.filter((event) => event.stateAId === busy).length, 20);
});

test('odluke na cekanju vide samo vlasnik i GM, sa drugom stranom odluke', async () => {
  const game = await setup();
  await insertPendingDecision({
    simulationId: game.id, stateId: game.member, post: 'foreign', optionKey: 'foreign.confederation', createdTurn: 0, expiresTurn: 1,
    kind: 'confederation_rights_propose', payload: { confederationId: game.parent, memberId: game.member }, summary: 'Predlozi uslove'
  });
  const { awaiting } = await game.read();
  assert.equal(awaiting.decisions.length, 1);
  assert.equal(awaiting.decisions[0].counterpartId, game.parent);
  assert.ok((await game.read({ id: 0, isGm: true })).awaiting);
  assert.equal((await game.read({ id: game.player.id + 1000 })).awaiting, null);
  assert.equal((await game.read(null)).awaiting, null);
});

test('rat je prvi, svi sporazumi su u redu, pretraga i filter rade zajedno', () => {
  const treaty = (id, kind) => ({ id, kind, status: 'active', stateAId: 1, stateBId: 3, endTurn: null, noticeTurn: null });
  const rows = buildRelationRows(1, {
    relations: [{ stateId: 2, name: 'Alfa', value: 90 }, { stateId: 3, name: 'Beta', value: 10 }, { stateId: 4, name: 'Gama', value: -5, warIds: [7] }],
    treaties: [treaty(1, 'alliance'), treaty(2, 'trade'), treaty(3, 'non_aggression')]
  });
  assert.deepEqual(selectRelationRows(rows).map((row) => row.name), ['Gama', 'Beta', 'Alfa']);
  assert.equal(rows[1].badges.length, 3);
  assert.deepEqual(selectRelationRows(rows, { filter: 'allies', query: 'be' }).map((row) => row.stateId), [3]);
  assert.equal(buildFilterOptions(rows, 'all').find((entry) => entry.key === 'war').count, 1);
  assert.equal(resolveSelectedRow(selectRelationRows(rows), '999').name, 'Gama');
});

test('brojac broji i ujedinjenja, tudja drzava ne ceka mene', () => {
  const data = {
    offers: [{ id: 1, status: 'pending', fromStateId: 2, toStateId: 1 }, { id: 2, status: 'rejected', fromStateId: 2, toStateId: 1 }],
    unifications: [{ id: 3, status: 'pending', hostStateId: 4, absorbedStateId: 1 }],
    awaiting: { decisions: [{ id: 5 }], negotiations: [] }
  };
  assert.equal(buildAttention(1, data, { proposals: 1 }).total, 4);
  const foreign = buildAttention(1, data, { isOwn: false });
  assert.equal(foreign.total, 0);
  assert.equal(foreign.outgoing.length, 1);
});

test('iste odluke i uzastopni isti dogadjaji se spajaju', () => {
  const decision = (id) => ({ id, kind: 'credit_offer', summary: `Ponuda ${id}`, expiresTurn: 5 + id, counterpartId: null });
  const [group] = groupDecisions([decision(1), decision(2)], new Map());
  assert.equal(group.count, 2);
  assert.equal(group.deadline, 6);
  const event = (id, kind) => ({ id, kind, stateAId: 1, stateBId: 2, turnNumber: id, relationDelta: 2 });
  const history = buildPairHistory(1, 2, [event(4, 'grant'), event(3, 'grant'), event(2, 'war_declared')]);
  assert.deepEqual(history.map((entry) => [entry.kind, entry.count, entry.delta]), [['grant', 2, 4], ['war_declared', 1, 2]]);
});
