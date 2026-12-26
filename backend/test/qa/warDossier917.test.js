import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { all, createEconomySimulation, run } from '../helpers/economyTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1451 (Issue #917): jedna tabela obje strane i tok rata po bitkama.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildWarCourse } = await import('../../../frontend/src/utils/warDossierUi.js');
const { buildWarHeadFacts } = await import('../../../frontend/src/utils/warScreenUi.js');
const { resolveHeldTerritory } = await import('../../src/repositories/simulationWarHeldTerritoryRepository.js');
const WarCourse = load('components/war/WarCourse.jsx').default;
const WarSidesTable = load('components/war/WarSidesTable.jsx').default;
const h = React.createElement;
const COLORS = { A: '#aa0000', B: '#00aa00' };
const WAR = { id: 7, sideAName: 'Sever', sideBName: 'Jug', heldTerritory: { A: 1600, B: 0 } };
const battle = (id, extra = {}) => ({
  id, name: `Bitka ${id}`, status: 'completed', attackerSide: 'A', defenderSide: 'B', outcome: 'attacker_won', isContact: true, territoryTransfer: 0,
  createdTurnNumber: id, createdYear: 1950, createdMonth: 1, endYear: 1950, endMonth: 4, completionReasonLabel: 'Branilac pao ispod praga snage', ...extra
});

test('pobjednik bitke je strana u ratu, a teritorija ide strani koja ju je uzela', () => {
  const { steps, score } = buildWarCourse({ war: WAR, battles: [
    battle(5, { status: 'active', outcome: null }),
    battle(2, { attackerSide: 'B', defenderSide: 'A' }),
    battle(1), battle(3, { outcome: 'draw' }),
    battle(4, { isContact: false, outcome: 'defender_gain', territoryTransfer: -40 })
  ] });
  assert.deepEqual(steps.map((step) => [step.id, step.result]), [
    [1, 'Pobjeda: Sever'], [2, 'Pobjeda: Jug'], [3, 'Bez pobjednika'], [4, 'Pobjeda: Jug'], [5, 'U toku']
  ]);
  assert.deepEqual(steps.map((step) => step.territory), [null, null, null, 'Jug +40 km²', null]);
  assert.equal(score, 'Sever 1 pobjeda · Jug 2 pobjede · bez pobjednika 1');
});

test('duži rat prikazuje posljednjih osam bitaka i vezu do ranijih', () => {
  const props = { simulationId: 1, war: WAR, colors: COLORS, emptyHint: 'Bitka nastaje na mapi.', onOpenArchive() {} };
  const html = renderInRouter(h(WarCourse, { ...props, battles: Array.from({ length: 11 }, (_, index) => battle(index + 1)) }));
  assert.match(html, /Ranije bitke: (<!-- -->)?3/);
  assert.equal(html.match(/Pobjeda: Sever/g).length, 8);
  assert.match(html, /wars\/7\/battles\/11/);
  const empty = renderInRouter(h(WarCourse, { ...props, battles: [] }));
  assert.match(empty, /Još nema bitaka\. (<!-- -->)?Bitka nastaje na mapi\./);
  assert.doesNotMatch(empty, /pobjeda/);
});

const losses = (quantity, points) => ({ quantity, points, byCategory: { tanks: { category: 'tanks', label: 'Tenkovi', quantity, points } } });
const side = (key, name, quantity, points, extra = {}) => ({
  key, name, losses: losses(quantity, points), unContingentLosses: { quantity: 0, points: 0 }, unMandate: null, participants: [
    { id: key, stateName: `${name} savez`, participantType: 'state', status: 'active', armyCount: 2, joinedYear: 1950, joinedMonth: 1, losses: { quantity, points } }
  ], ...extra
});

test('jedna tabela čuva komade i poene obje strane, UN i učesnike', () => {
  const sides = {
    A: side('A', 'Sever', 30, 200),
    B: side('B', 'Jug', 10, 50, { unMandate: { resolutionNumber: 12, title: 'Mandat' }, unContingentLosses: { quantity: 4, points: 9 } })
  };
  sides.A.participants.push({ ...sides.A.participants[0], id: 'x', stateName: 'Bivši', status: 'exited', exitedYear: 1951, exitedMonth: 7, exitReasonLabel: 'Mir' });
  const html = renderInRouter(h(WarSidesTable, { sides, leadingSide: 'B', colors: COLORS }));
  assert.equal(html.match(/<table/g).length, 1);
  assert.match(html, /<td>30<\/td><td>200<\/td><th scope="row">Tenkovi.*?<td class="is-better">50.*?manji gubitak.*?<\/td><td>10<\/td>/);
  assert.match(html, /width:80%/);
  for (const text of [/rezolucija #(<!-- -->)?12/, /izgubio je (<!-- -->)?4/, /Izašla \(Mir\) · Januar 1950\. – Jul 1951\./, /Vodi/, /vojski: 2/]) assert.match(html, text);
});

test('zemlja druge strane se broji sa mape, sa članicama konfederacije', async () => {
  const simulationId = await createEconomySimulation();
  const [map] = await all('SELECT id, cell_km2, holders, officials FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  assert.ok(map);
  const officials = JSON.parse(map.officials).map(Number);
  const [first, second] = [...new Set(officials)];
  const holders = [...officials];
  officials.map((owner, index) => (owner === second ? index : -1)).filter((index) => index >= 0).slice(0, 3).forEach((index) => { holders[index] = first; });
  await run('UPDATE simulation_maps SET holders = ? WHERE id = ?;', [JSON.stringify(holders), map.id]);
  const party = (stateId, key, status = 'active') => ({ stateId, side: key, status });
  const km2 = 3 * Number(map.cell_km2);
  assert.deepEqual(await resolveHeldTerritory(simulationId, [party(first, 'A'), party(second, 'B')], new Map()), { A: km2, B: 0 });
  assert.deepEqual(await resolveHeldTerritory(simulationId, [party(99999, 'B'), party(second, 'A')], new Map([[99999, [{ stateId: first }]]])), { A: 0, B: km2 });
  assert.deepEqual(await resolveHeldTerritory(simulationId, [party(first, 'A', 'exited'), party(second, 'B')], new Map()), { A: 0, B: 0 });
});

test('zaglavlje rata koristi istu teritoriju kao tok rata', () => {
  const value = (war) => buildWarHeadFacts({ war }).find((fact) => fact.key === 'territory').value;
  assert.equal(value({ ...WAR, netTerritoryForSideA: 0 }), '+1.600 km²');
  assert.equal(value({ ...WAR, heldTerritory: null, netTerritoryForSideA: 5 }), '+5 km²');
});
