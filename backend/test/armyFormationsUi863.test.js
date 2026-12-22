import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadFrontendModule } from './frontendRenderHarness.js';

// Površina „Formacije“ i prostorna provjera: spisak, izbor, ciljevi, prijedlog i poruke (REQ-SW-1361, REQ-SW-1362, Issue #863).
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/utils/${name}`, import.meta.url)));
const { buildArmyStructureIndex } = load('armyCommandCenterUi.js');
const { buildBoardRows, countFilters, filterBoardRows, nextSelection, resolveSelectionRoots, summarizeSelection } = load('armyFormationBoardUi.js');
const { TOP_LEVEL, listMoveTargets, toParentId } = load('armyFormationMoveUi.js');
const { buildRegroupPlan, listRegroupLevels, previewRegroup } = load('armyRegroupUi.js');
const { planFormationGather } = load('armyGatherUi.js');
const { describeGroupBatch } = load('armyGroupBatchUi.js');
const { describeSelectionOrders, listUnitOrders } = load('mapUnitOrdersUi.js');
const { formatFillWithShortage } = load('armyNodeFormationUi.js');
const { buildFormationLinks, resolveFrame } = load('armyFormationMapUi.js');

// Položaj je u km, a mapCell je indeks tačke: test ne zavisi od veličine ćelije.
const POINTS = [[0, 0], [10, 0], [300, 0], [310, 0], [320, 0], [305, 5]].map(([x, y]) => ({ x, y }));
const positions = { pointOf: (cell) => POINTS[cell] ?? null, toMap: ({ x, y }) => [x, y] };
const rifles = (current, maximum) => [{ category: 'small_arms', current, maximum, missing: Math.max(0, maximum - current), excess: 0 }];
const unit = (id, parentGroupId, mapCell, extra = {}) => ({
  id, type: 'unit', name: `${id}. bataljon`, parentGroupId, mapCell, zone: 'active', unitType: 'infantry', points: 10, totalPersonnel: 500,
  locationName: `Grad ${mapCell}`, capacity: rifles(500, 500), engagedBattleId: null, ...extra
});
const holding = (id, parentGroupId, extra = {}) => ({ id, type: 'holding', name: `${id}. brigada`, parentGroupId, zone: 'active', ...extra });
const groups = [
  { id: 9, type: 'unit', name: 'Rezerva', isDefault: true, parentGroupId: null, zone: 'reserve', smallArmsCount: 40 },
  holding(1, null, { name: 'KoV', branchKind: 'land' }), holding(2, 1), holding(3, 1),
  unit(21, 2, 0), unit(22, 2, 1), unit(23, 2, 2, { capacity: rifles(400, 500) }),
  unit(31, 3, 3), unit(32, 3, 4, { zone: 'formation', zoneOwnerGroupId: 32 })
];
const index = buildArmyStructureIndex(groups);
const rows = buildBoardRows(index, positions);
const row = (id) => rows.find((entry) => entry.id === id);

test('spisak ide redom stabla, bez Rezerve, sa rasponom formacije i udaljenošću jedinice', () => {
  assert.deepEqual(rows.map((entry) => entry.id), [1, 2, 21, 22, 23, 3, 31, 32]);
  assert.deepEqual(rows.map((entry) => entry.depth), [0, 1, 2, 2, 2, 1, 2, 2]);
  assert.equal(row(2).range, 300);
  assert.equal(row(2).missing, 100);
  assert.ok(row(23).distance > 190);
  assert.equal(row(1).distance, null);
  const blind = buildBoardRows(index, null);
  assert.deepEqual(blind.map((entry) => entry.distance), blind.map(() => null), 'bez mape spisak radi, udaljenosti nema');
});

test('filter broji jedinice i zadržava njihove formacije, a skupljena formacija krije podređene', () => {
  assert.deepEqual(countFilters(rows), { all: 5, short: 1, far: 1, reserve: 1, battle: 0 });
  assert.deepEqual(filterBoardRows(rows, { filter: 'short' }).map((entry) => entry.id), [1, 2, 23]);
  assert.deepEqual(filterBoardRows(rows, { search: 'grad 4' }).map((entry) => entry.id), [1, 3, 32]);
  assert.deepEqual(filterBoardRows(rows, { collapsed: new Set([2]) }).map((entry) => entry.id), [1, 2, 3, 31, 32]);
});

test('klik bira jedan red, Ctrl dodaje i skida, Shift bira niz', () => {
  const visibleIds = rows.map((entry) => entry.id);
  assert.deepEqual([...nextSelection(new Set([21]), 22)], [22]);
  assert.deepEqual([...nextSelection(new Set([21]), 22, { additive: true })], [21, 22]);
  assert.deepEqual([...nextSelection(new Set([21, 22]), 22, { additive: true })], [21]);
  assert.deepEqual([...nextSelection(new Set([21]), 23, { range: true, anchorId: 21, visibleIds })], [21, 22, 23]);
});

test('zbir izbora ne broji jedinicu dvaput kada je izabrana i njena formacija', () => {
  assert.deepEqual(resolveSelectionRoots(index, new Set([2, 21, 31, 777])), [2, 31]);
  const summary = summarizeSelection(index, new Set([2, 23]), positions);
  assert.equal(summary.units.length, 3);
  assert.equal(summary.personnel, 1500);
  assert.equal(summary.missing, 100);
  assert.deepEqual(summary.supply.find((entry) => entry.value === 'small_arms'), {
    key: 'smallArmsCount', value: 'small_arms', label: 'Puške', short: 'PUS', current: 1400, maximum: 1500, missing: 100, reserve: 40
  });
});

test('ciljevi: moguće formacije po udaljenosti, izbor sam sebi nije cilj, a nemoguće nose razlog', () => {
  const targets = listMoveTargets(index, [23], positions);
  assert.equal(targets[0].id, 3);
  assert.equal(targets[0].error, '');
  assert.match(targets.find((target) => target.id === 2).error, /već ovdje/);
  assert.equal(listMoveTargets(index, [2], positions).some((target) => target.id === 2), false);
  assert.ok(listMoveTargets(index, [1], positions).every((target) => /Vid vojske/.test(target.error)));
  assert.equal(toParentId(TOP_LEVEL), null);
  assert.equal(toParentId('3'), 3);
});

test('prijedlog prebacuje samo udaljenu jedinicu i pokazuje raspon prije i poslije; skidanje stavke ga vraća', () => {
  const plan = buildRegroupPlan(index, positions);
  assert.deepEqual(plan.moves, [{ memberId: 23, fromId: 2, toId: 3 }]);
  assert.deepEqual(listRegroupLevels(index, positions).map((level) => level.key), ['units']);
  const accepted = previewRegroup(index, plan, new Set([23]));
  assert.ok(accepted.moves[0].kmAfter < accepted.moves[0].kmBefore);
  const [second] = accepted.formations;
  assert.deepEqual([second.rangeBefore, second.rangeAfter, second.sizeBefore, second.sizeAfter, second.isTouched], [300, 10, 3, 2, true]);
  const rejected = previewRegroup(index, plan, new Set());
  assert.deepEqual(rejected.formations.map((entry) => [entry.isTouched, entry.rangeBefore === entry.rangeAfter]), [[false, true], [false, true]]);
  assert.deepEqual(buildRegroupPlan(index, null).moves, [], 'bez mape nema prijedloga');
});

test('okupljanje šalje samo udaljenu jedinicu u slobodan grad bliže sredini', () => {
  const units = [21, 22, 23].map((id) => index.groupsById.get(id));
  const cities = [{ id: 71, name: 'Blizu', cell: 1 }, { id: 72, name: 'Daleko', cell: 5 }];
  const plan = planFormationGather(units, cities, positions);
  assert.ok(plan.every((entry) => entry.type === 'garrison'));
  assert.equal(new Set(plan.map((entry) => entry.cityId)).size, plan.length);
  assert.deepEqual(planFormationGather(units.slice(0, 1), cities, positions), []);
  assert.deepEqual(planFormationGather(units, cities, null), []);
});

test('poruke kažu šta je urađeno i šta nije', () => {
  const after = { groups, batch: { applied: 2, skipped: 1, removed: [4], formationId: 3 } };
  const say = (payload, batch = after.batch) => describeGroupBatch(payload)(null, { ...after, batch });
  assert.equal(say({ action: 'move', moves: [{ groupId: 21, parentGroupId: 3 }, { groupId: 22, parentGroupId: 3 }] }), 'Premješteno u „3. BRIGADA“: 2. Uklonjeno praznih formacija: 1.');
  assert.match(say({ action: 'move', moves: [{ groupId: 21, parentGroupId: null }] }), /na vrh vojske/);
  assert.match(say({ action: 'createFormation' }), /Napravljena je formacija „3\. BRIGADA“/);
  assert.match(say({ action: 'refill' }, { applied: 0 }), /Ništa nije prebačeno/);
  assert.match(say({ action: 'elite', eliteLevel: 3 }), /„Elitna“/);
  assert.match(say({ action: 'autoRefill', enabled: false }), /isključena/);
  assert.match(say({ action: 'formation', formationAction: 'reserve' }), /Preskočeno: 1/);
});

test('naređenja na stranici vojske su ista kao na mapi', () => {
  assert.deepEqual(listUnitOrders({}).map((entry) => entry.type), ['move', 'attack', 'hold', 'join_battle', 'retreat', 'garrison', 'patrol']);
  assert.deepEqual(listUnitOrders({ isAirOnly: true, hasAir: true }).map((entry) => entry.label), ['Premjesti u bazu', 'Uključi u bitku']);
  assert.deepEqual(listUnitOrders({ hasAir: true }).at(-1).label, 'Rebaziraj avijaciju');
  assert.deepEqual(listUnitOrders({ isReserveOnly: true }).map((entry) => entry.label), ['Premjesti u grad']);
  assert.equal(describeSelectionOrders([{ order: null }]), 'Naređenje: Bez naređenja');
  assert.equal(describeSelectionOrders([{ order: { type: 'move', path: [1, 2] } }, { order: { type: 'hold' } }]), 'Na putu: 1 od 2 jedinica.');
});

test('popuna sa manjkom nikad nije 100%, a karta kadrira vojsku i spaja jedinice sa težištem', () => {
  assert.equal(formatFillWithShortage(0.998, 1), '99%');
  assert.equal(formatFillWithShortage(1, 0), '100%');
  const nodeById = new Map(groups.filter((group) => group.mapCell !== undefined).map((group) => [group.id, POINTS[group.mapCell]]));
  const links = buildFormationLinks({ rows, nodeById, highlightIds: new Set([21]), positions });
  assert.equal(links.length, 5);
  assert.equal(links.filter((link) => link.isSelected).length, 1);
  const frame = resolveFrame(POINTS, { x: 0, y: 0, width: 1000, height: 1000 }, 'a');
  assert.deepEqual([frame.x, frame.y], [160, 2.5]);
  assert.ok(frame.zoomRatio > 1 && frame.zoomRatio <= 6);
  assert.equal(resolveFrame([], { width: 1, height: 1 }, 'a'), null);
});
