import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTaskGroups, buildTaskRegisters, countAwaiting, isNothingWaiting } from '../../../frontend/src/utils/headquartersTasksUi.js';
import { JUG, SUMMARY, TASKS, build, rowsOf, task } from '../helpers/turnTaskFixtures.js';

// REQ-SW-1401 (Issue #879): grupe, brojanje i dugmad spiska "Za ovaj potez".
test('spisak ima grupe po hitnosti, a svaki red dugme i put na svoju stavku', () => {
  const groups = Object.fromEntries(build().map((group) => [group.key, group]));
  assert.deepEqual(Object.keys(groups), ['now', 'waiting', 'better', 'wars']);
  assert.deepEqual(groups.now.items.map((item) => [item.title, item.states[0].name, item.label, item.action.id]), [['Kredit', 'Srbija', 'Odgovori', 12]]);
  const [decision, offer, peace, proposal] = groups.waiting.items;
  assert.ok(decision.consequence, 'posljedica dolazi iz spiska odluka');
  assert.equal(offer.to, '/simulations/7/states/6?tab=relations&panel=talks&offer=3');
  assert.equal(peace.to, '/simulations/7/wars/21?tab=negotiations');
  assert.deepEqual([proposal.detail, proposal.action], ['predlaže Marko', { type: 'inbox', id: 4 }]);
  assert.deepEqual(groups.better.items.map((item) => [item.label, item.to]), [['Rasporedi', '/simulations/7/states/5?tab=economy&view=budgets&pot=military']]);
  assert.deepEqual(groups.wars.items.map((item) => [item.to, item.states.map((state) => state.name), item.detail]),
    [['/simulations/7/wars/21', ['Jugoslavija'], 'bitaka u toku: 2'], ['/simulations/7/wars/22', ['Srbija'], '']]);
  assert.equal(countAwaiting(build()), 5, 'savjet i rat se ne broje u ono što čeka odgovor');
});

test('svaka vrsta stavke vodi tačno na svoje rješenje', () => {
  const link = (source, target) => rowsOf(buildTaskGroups({ summary: { tasks: { turnNumber: 8, items: [task('k', source, 'waiting', 'x', JUG, target)] } } }))[0].items[0];
  const cases = [
    ['negotiation', { type: 'negotiation', id: 9 }, 'Otvori ponudu', 'market?state=5&tab=negotiations&negotiation=9'],
    ['government', { type: 'government', id: 5 }, 'Otvori Vladu', 'states/5?tab=government'],
    ['shortage', { type: 'shortage', id: 30, category: 'tanks' }, 'Naruči', 'market?state=5&army=30&category=tanks'],
    ['pot_deficit', { type: 'budgets', id: 5, pot: 'foreign' }, 'Rasporedi', 'states/5?tab=economy&view=budgets&pot=foreign'],
    ['unemployment', { type: 'factories', id: 5 }, 'Uloži u fabrike', 'states/5?tab=factories'],
    ['engineers', { type: 'engineers', id: 5 }, 'Rasporedi', 'engineers?state=5&status=unemployed'],
    ['un_vote', { type: 'un_vote', id: 2 }, 'Glasaj', 'un?tab=resolutions&section=votes&resolution=2']
  ];
  for (const [source, target, label, path] of cases) {
    const row = link(source, target);
    assert.deepEqual([row.label, row.to], [label, `/simulations/7/${path}`]);
  }
});

test('bez spiskova stavke ostaju, a „Ništa ne čeka“ traži prazne grupe i sve učitane izvore', () => {
  assert.equal(countAwaiting(build({ ...SUMMARY, decisions: null, warRecords: null })), 5);
  assert.deepEqual(build(null), []);
  const empty = { counts: {}, wars: [], tasks: { turnNumber: 8, items: [], failedSources: [] } };
  assert.equal(isNothingWaiting(empty, build(empty)), true);
  assert.equal(isNothingWaiting(null, []), false);
  assert.equal(isNothingWaiting({ ...empty, tasks: { ...empty.tasks, failedSources: ['kase'] } }, []), false);
  assert.equal(isNothingWaiting(SUMMARY, build()), false);
  const advice = { ...SUMMARY, tasks: { ...SUMMARY.tasks, items: TASKS.slice(5) } };
  assert.equal(isNothingWaiting(advice, build(advice)), true, 'savjet ne znači da nešto čeka');
  assert.deepEqual(buildTaskRegisters(SUMMARY, 7).map((entry) => [entry.key, entry.count, entry.to]), [['decisions', 2, undefined], ['proposals', 1, undefined],
    ['offers', 1, undefined], ['peace', 1, '/simulations/7/wars?tab=peace'], ['wars', 2, '/simulations/7/wars']]);
});

test('vide se najviše tri savjeta, a sakriveni ustupa mjesto sljedećem', () => {
  const advice = Array.from({ length: 5 }, (_, index) => task(`idle_money:${index}`, 'idle_money', 'better', `Savjet ${index}`, JUG, { type: 'budgets', id: 5 }, { severity: 10 }));
  const summary = { ...SUMMARY, tasks: { turnNumber: 8, items: advice, failedSources: [] } };
  const shown = (hidden) => build(summary, hidden).find((group) => group.key === 'better').items.map((item) => item.title);
  assert.deepEqual(shown({}), ['Savjet 0', 'Savjet 1', 'Savjet 2']);
  assert.deepEqual(shown({ 'idle_money:0': { turn: 8, severity: 10 } }), ['Savjet 1', 'Savjet 2', 'Savjet 3']);
});
