import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import {
  all, createConfederation, createSimulation, createState, createWarRecord, getWarDetailRecord, removeTemporaryDatabase, run
} from '../helpers/warBattleTestHarness.js';

// Objava rata igrača: pregled bez izvršenja, ista pravila, potvrda viđenog stanja (REQ-SW-1392, Issue #886).
const { listWarRecords, previewWarRecord } = await import('../../src/services/simulationWarService.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { listRelationRows, setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { insertPeaceClause } = await import('../../src/repositories/simulationWarPeaceClauseSharedRepository.js');
const { getStateThreatsRecord } = await import('../../src/services/diplomacy/threatService.js');
const { resolveWarErrorResponse } = await import('../../src/services/warErrors.js');
const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildConsequences, buildForceTable, describeBalance, sumForces } = load('utils/warDeclarationUi.js');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const Wars = load('pages/SimulationWarsPage.jsx').default;
const { Route, Routes } = (await import('../helpers/frontendRenderHarness.js')).requireFrontend('react-router-dom');
const h = React.createElement;

test.after(removeTemporaryDatabase);

async function setup() {
  const id = await createSimulation(`Objava-${Date.now()}-${Math.random()}`);
  const names = { italija: 'Italija', austrija: 'Austrija', srbija: 'Srbija', hrvatska: 'Hrvatska', grcka: 'Grčka' };
  const ids = {};
  for (const [key, name] of Object.entries(names)) ids[key] = await createState(id, name, 50000);
  ids.savez = await createConfederation(id, 'Savez', [ids.srbija, ids.hrvatska]);
  await insertTreaty(id, { kind: 'non_aggression', stateAId: ids.italija, stateBId: ids.srbija, startTurn: 0, endTurn: 12 });
  await insertTreaty(id, { kind: 'alliance', stateAId: ids.srbija, stateBId: ids.austrija, startTurn: 0 });
  await insertTreaty(id, { kind: 'alliance', stateAId: ids.italija, stateBId: ids.grcka, startTurn: 0 });
  await previewWarRecord(id, sides(ids.italija, ids.srbija));
  return { id, ids };
}

const sides = (own, opponent) => ({ sideAParticipantIds: [own], sideBParticipantIds: [opponent] });
const names = { name: 'Rat', sideAName: 'Italija', sideBName: 'Srbija' };
const countWars = async (id) => (await all('SELECT COUNT(*) AS total FROM simulation_wars WHERE simulation_id = ?;', [id]))[0].total;
const snapshotDb = async (id) => JSON.stringify([
  await listRelationRows(id), await all('SELECT id, status FROM simulation_treaties WHERE simulation_id = ?;', [id]),
  await all('SELECT id, kind FROM simulation_relation_events WHERE simulation_id = ?;', [id]), await countWars(id),
  await all('SELECT id FROM simulation_treaty_offers WHERE simulation_id = ?;', [id])
]);

test('pregled ništa ne mijenja, niti ga drugi čitalac vidi dok traje, a daje iste posljedice kao objava', async () => {
  const { id, ids } = await setup();
  const before = await snapshotDb(id);
  const pending = previewWarRecord(id, sides(ids.italija, ids.srbija));
  let isDone = false;
  pending.finally(() => { isDone = true; });
  while (!isDone) assert.equal(await countWars(id), 0, 'probni rat je vidljiv drugom zahtjevu');
  const preview = await pending;
  assert.equal(await snapshotDb(id), before);

  const { consequences } = preview;
  assert.deepEqual(consequences.joined.map((entry) => [entry.name, entry.side]), [['Savez', 'B']]);
  assert.deepEqual(consequences.calls.map((entry) => [entry.name, entry.callerName, entry.side]), [['Austrija', 'Srbija', 'B']]);
  assert.deepEqual(consequences.undecidedMembers.map((entry) => entry.name), ['Hrvatska']);
  assert.deepEqual(consequences.treaties.map((entry) => [entry.kind, entry.isBroken, entry.endTurn]), [['non_aggression', true, 12]]);
  assert.equal(consequences.reputation[0].after - consequences.reputation[0].before, -25);

  const result = await createWarRecord(id, { ...names, ...sides(ids.italija, ids.srbija), previewKey: preview.key });
  const relations = new Map((await listRelationRows(id)).map((row) => [`${row.stateAId}:${row.stateBId}`, row.value]));
  const valueOf = (left, right) => relations.get([left, right].sort((a, b) => a - b).join(':')) ?? 0;
  assert.ok(consequences.relations.length >= 2, 'odnos sa napadnutom državom i njenom konfederacijom');
  for (const entry of [...consequences.relations, ...consequences.otherRelations]) assert.equal(valueOf(entry.stateId, entry.otherId), entry.after, entry.otherName);
  const participants = (await getWarDetailRecord(id, result.createdWarId)).sides.B.participants.map((entry) => entry.stateId);
  assert.deepEqual(participants.sort(), [ids.srbija, ids.savez].sort());
});

test('promijenjeno stanje vraća nov pregled umjesto rata, a tek njegova potvrda objavljuje rat', async () => {
  const { id, ids } = await setup();
  const old = await previewWarRecord(id, sides(ids.italija, ids.srbija));
  await insertTreaty(id, { kind: 'alliance', stateAId: ids.srbija, stateBId: ids.grcka, startTurn: 0 });
  await run("UPDATE simulation_treaties SET status = 'cancelled' WHERE simulation_id = ? AND state_a_id = ? AND kind = 'alliance';", [id, ids.italija]);
  const before = await snapshotDb(id);
  const error = await createWarRecord(id, { ...names, ...sides(ids.italija, ids.srbija), previewKey: old.key }).catch((failure) => failure);
  const { statusCode, body } = resolveWarErrorResponse(error);
  assert.deepEqual([statusCode, body.code], [409, 'war_preview_changed']);
  assert.ok(body.preview.consequences.calls.some((entry) => entry.name === 'Grčka'));
  assert.equal(await snapshotDb(id), before, 'odbijena potvrda ne ostavlja trag');
  await createWarRecord(id, { ...names, ...sides(ids.italija, ids.srbija), previewKey: body.preview.key });
  assert.equal(await countWars(id), 1);
});

test('mirovni pakt zaključava objavu istim razlogom kojim je server odbija', async () => {
  const { id, ids } = await setup();
  const { createdWarId } = await createWarRecord(id, { ...names, ...sides(ids.italija, ids.austrija) });
  const { lastID } = await run(
    `INSERT INTO simulation_war_peace_agreements (simulation_id, war_id, name, scope, signed_turn_number, signed_year, signed_month)
     VALUES (?, ?, 'Rimski mir', 'comprehensive', 0, 2030, 1);`, [id, createdWarId]
  );
  const clauseId = await insertPeaceClause(id, lastID, 1, { type: 'general', title: 'Pakt', description: 'Pakt o nenapadanju' });
  await run(
    `INSERT INTO simulation_peace_obligations (simulation_id, war_id, agreement_id, clause_id, obligation_type, first_state_id, second_state_id,
       first_state_name_snapshot, second_state_name_snapshot, starts_turn_number, until_turn_number, until_year, until_month)
     VALUES (?, ?, ?, ?, 'non_aggression', ?, ?, 'Italija', 'Austrija', 0, 24, 2032, 1);`, [id, createdWarId, lastID, clauseId, ids.italija, ids.austrija]
  );
  const preview = await previewWarRecord(id, sides(ids.italija, ids.austrija));
  assert.deepEqual([preview.key, preview.consequences, preview.blocker.code], [null, null, 'non_aggression_pact_active']);
  await assert.rejects(createWarRecord(id, { ...names, ...sides(ids.italija, ids.austrija) }), { message: preview.blocker.message });
});

test('pregled traži vlasništvo nad našom stranom', async () => {
  const { id, ids } = await setup();
  const { lastID: playerId } = await run("INSERT INTO simulation_players (simulation_id, name) VALUES (?, 'Ana');", [id]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, ids.italija]);
  const ask = (body) => authorizeMultiplayerRequest({ method: 'POST', path: '/wars/preview', simulationId: id, player: { id: playerId }, body });
  assert.equal(await ask(sides(ids.italija, ids.srbija)), null);
  assert.ok(await ask(sides(ids.srbija, ids.italija)));
});

test('nepoznata snaga ostaje nepoznata, a članica se ne broji uz svoju konfederaciju', () => {
  const profile = (stateId, points, changes = {}) => ({ stateId, points, soldiers: 1, agreements: [], ...changes });
  assert.equal(sumForces([profile(1, 10), profile(2, null)]).points, null);
  assert.equal(sumForces([profile(9, 30, { isConfederation: true }), profile(1, 10, { confederationId: 9 })]).points, 30);
  assert.equal(buildForceTable({ own: [profile(1, 10)], opponents: [profile(2, null)] }).rows[0].other, 'nije poznato');
  assert.deepEqual([describeBalance(100, 50), describeBalance(50, 55), describeBalance(null, 5)],
    ['Mi smo 2 puta jači.', 'Snage su približno jednake.', 'Odnos snaga nije poznat.']);
});

async function openWars(t, { id, mode, playerId }) {
  const before = globalThis.fetch;
  const sent = [];
  const simulation = { id, mode, states: await all('SELECT id, name, player_id AS playerId FROM simulation_states WHERE simulation_id = ?;', [id]), players: [{ id: 1, name: 'Ana' }] };
  localStorage.setItem(`armiskop.multiplayer.seat.${id}`, String(playerId));
  globalThis.fetch = async (url, options = {}) => {
    const address = new URL(url).pathname.slice(4);
    const body = options.body ? JSON.parse(options.body) : null;
    if (options.method === 'POST') sent.push([address.split('/').pop(), body]);
    try {
      const data = address.endsWith('/wars/preview') ? await previewWarRecord(id, body)
        : address.endsWith('/threats') ? await getStateThreatsRecord(id, address.split('/').at(-2))
        : address.endsWith('/wars') ? (options.method === 'POST' ? await createWarRecord(id, body) : await listWarRecords(id))
          : address.endsWith('/status') ? { players: simulation.players, proposals: [] } : address === `/simulations/${id}` ? simulation : {};
      return new Response(JSON.stringify({ data }));
    } catch (error) {
      const { statusCode, body: failure } = resolveWarErrorResponse(error);
      return new Response(JSON.stringify(failure), { status: statusCode });
    }
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: id }, h(Routes, null, h(Route, { path: '/simulations/:simulationId/wars', element: h(Wars) }),
    h(Route, { path: '*', element: h('p', null, 'Ratna soba') }))), { path: `/simulations/${id}/wars` });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem(`armiskop.multiplayer.seat.${id}`);
    globalThis.fetch = before;
  });
  const settle = () => React.act(async () => { await new Promise((resolve) => { setTimeout(resolve, 400); }); });
  await settle();
  return Object.assign(view, { sent, settle });
}

const dialog = () => document.querySelector('[role="dialog"]');
async function choose(select, value) {
  await React.act(async () => {
    select.value = String(value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

test('igrač bira samo protivnika, vidi posljedice i potvrđuje na zasebnom koraku', async (t) => {
  const { id, ids } = await setup();
  await run('UPDATE simulation_states SET player_id = 1 WHERE id = ?;', [ids.italija]);
  await setRelationValue(id, ids.italija, ids.srbija, -10, 0);
  const view = await openWars(t, { id, mode: 'multiplayer', playerId: 1 });
  assertSameNode(findButton(view.container, 'Kreiraj rat'), null);
  await click(findButton(view.container, 'Objavi rat'));
  assert.equal(dialog().querySelectorAll('select, input').length, 1);
  await choose(dialog().querySelector('select'), ids.srbija);
  await view.settle();
  const text = dialog().textContent;
  for (const part of ['Kršimo: pakt o nenapadanju', 'Savez odmah ulazi u rat', 'Austrija može ući u rat na strani protivnika', 'Naši saveznici ne dobijaju poziv', 'Nemamo povod za rat']) assert.ok(text.includes(part), part);
  assert.doesNotMatch(text, /Strana [AB]|%/);
  assertSameNode(dialog().querySelector('button[type="submit"]'), null, 'procjena ne objavljuje rat');
  await click(findButton(dialog(), 'Nastavi na potvrdu'));
  assert.equal(dialog().querySelector('input').value, 'Rat Italija – Srbija');
  assert.equal(await countWars(id), 0);
  await React.act(async () => { dialog().querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await view.settle();
  assert.equal(await countWars(id), 1);
  assert.match(view.location.pathname, /\/wars\/\d+$/);
  assert.ok(view.sent.at(-1)[1].previewKey);
});

test('posmatrač vidi zaključanu objavu, a GM zadržava obrazac sa dvije strane', async (t) => {
  const { id } = await setup();
  const observer = await openWars(t, { id, mode: 'multiplayer', playerId: 1 });
  assert.match(findButton(observer.container, 'Objavi rat').textContent, /zaključano: Rat objavljuje samo igrač koji vodi državu/);
  const other = await setup();
  const gm = await openWars(t, { id: other.id, mode: 'gm', playerId: 0 });
  await click(findButton(gm.container, 'Kreiraj rat'));
  assert.match(dialog().textContent, /Strana A.*Strana B/);
});

test('saveznik na našoj strani nije rizik, a UN se pominje samo uz pravilo ili otvoreno glasanje', () => {
  const base = { own: [{ stateId: 1, allies: [] }], consequences: { relations: [], otherRelations: [], reputation: [], treaties: [], joined: [], calls: [], undecidedMembers: [], diplomats: [] }, un: { violations: [], resolutions: [] } };
  assert.deepEqual(buildConsequences(base), []);
  const rows = buildConsequences({ ...base, un: { violations: ['x'], resolutions: [{ number: 1004, title: 'Embargo' }] } });
  assert.deepEqual(rows.map((entry) => entry.text), ['UN smije dati protivniku mandat za napad na nas', 'U UN-u se glasa o rezoluciji #1004']);
});
