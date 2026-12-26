import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveNewUnitRank } from '../../../shared/military/generalRankPolicy.js';

const unit = (eliteLevel) => ({ type: 'unit', isDefault: false, eliteLevel });

test('general razdvaja nove jedinice po rangu prema rodu', () => {
  const army = { groups: [] };
  assert.equal(resolveNewUnitRank(army, 'infantry'), 1);
  assert.equal(resolveNewUnitRank(army, 'armored'), 3);
});

test('udio elitnih nivoa je ogranicen pa se zeljeni rang spusta', () => {
  const army = { groups: Array.from({ length: 8 }, () => unit(1)).concat([unit(4), unit(4)]) };
  assert.equal(resolveNewUnitRank(army, 'special'), 3);
  const crowded = { groups: Array.from({ length: 5 }, () => unit(3)).concat(Array.from({ length: 5 }, () => unit(1))) };
  assert.ok(resolveNewUnitRank(crowded, 'armored') < 3);
});

test('vise novih jedinica u istom potezu ne dobija isti visoki rang', () => {
  const army = { groups: Array.from({ length: 6 }, () => unit(1)) };
  const planned = [];
  for (let index = 0; index < 3; index += 1) planned.push({ eliteLevel: resolveNewUnitRank(army, 'armored', planned) });
  assert.ok(new Set(planned.map((entry) => entry.eliteLevel)).size > 1);
});
