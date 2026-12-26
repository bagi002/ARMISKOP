import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_EXPIRING_ITEMS, resolveExpiringTurnItems } from '../../../frontend/src/utils/endTurnCheckUi.js';
import { buildTaskGroups } from '../../../frontend/src/utils/headquartersTasksUi.js';
import { SRB, task } from '../helpers/turnTaskFixtures.js';

const check = (items, turnNumber = 27, listTurn = 27) => resolveExpiringTurnItems({
  groups: buildTaskGroups({ summary: { tasks: { turnNumber: listTurn, items, failedSources: [] }, wars: [{ id: 10, name: 'Granični rat' }] } }),
  simulationId: 7, listTurn, turnNumber
});
const decision = (id, urgency, extra) => task(`decision:${id}`, 'decision', urgency, `Odluka ${id}`, SRB, { type: 'decision', id }, extra);

test('bez učitanog spiska ili broja poteza provjera ne blokira potez (#901)', () => {
  const nothing = { items: [], total: 0, extraCount: 0 };
  assert.deepEqual(resolveExpiringTurnItems({ groups: [], simulationId: 7, listTurn: null, turnNumber: 27 }), nothing);
  assert.deepEqual(check([decision(1, 'now')], null), nothing);
  assert.deepEqual(check([decision(1, 'now')], 28), nothing, 'spisak prošlog poteza ne zadržava novi');
});

test('bira samo stavke koje stvarno ističu u tekućem potezu, bez savjeta i ratova (#901)', () => {
  const result = check([
    task('offer:offer-9', 'offer', 'now', 'Trgovina · Grčka', SRB, { type: 'treaty_offer', id: 9 }), decision(1, 'now'), decision(2, 'waiting'),
    decision(3, 'waiting', { info: true }), task('idle_money:6', 'idle_money', 'better', 'U kasi stoji novac', SRB, { type: 'budgets', id: 6 })
  ]);
  assert.deepEqual([result.total, result.extraCount], [2, 0]);
  assert.deepEqual(result.items.map((item) => item.key), ['offer:offer-9', 'decision:1']);
  assert.equal(result.items[0].to, '/simulations/7/states/6?tab=relations&panel=talks&offer=9');
  assert.deepEqual(result.items[1].action, { type: 'dispatch', id: 1, isQueue: false });
});

test('prikazuje najviše 5 stavki i računa ostatak (#901)', () => {
  const result = check(Array.from({ length: 7 }, (_, index) => decision(index + 1, 'now', index === 6 ? { count: 3 } : {})));
  assert.equal(result.items.length, MAX_EXPIRING_ITEMS);
  assert.deepEqual([result.total, result.extraCount], [9, 4], 'spojeni red nosi onoliko stavki koliko piše');
});
