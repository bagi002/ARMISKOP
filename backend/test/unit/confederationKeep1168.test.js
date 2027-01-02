import assert from 'node:assert/strict';
import test from 'node:test';
import { splitConfederationFactoryKeep } from '../../../shared/government/confederationFactoryKeep.js';
import { describePotCard } from '../../../frontend/src/utils/stateMoneyStreamUi.js';
import { listUnkeptFactories } from '../../../shared/government/factoryKeepPolicy.js';

// Ko plaća čuvanje nivoa fabrika u konfederaciji (REQ-SW-1550, #1168).
const factory = (id, xp, level) => ({ id, name: `F${id}`, level, xp, engineerEffects: {}, xpPointCost: 300, decayReduction: 0, isEligible: true });
const FACTORIES = [factory(1, 1005, 5), factory(2, 302, 3)];
const [BIG, SMALL] = listUnkeptFactories(FACTORIES, 0).map((entry) => entry.cost);
const member = (money, keeps = true) => ({ stateId: 2, name: 'Republika', keeps, money, factories: FACTORIES });
const split = (federalMoney, members) => splitConfederationFactoryKeep({ federation: { keeps: true, money: federalMoney, factories: FACTORIES }, members });

test('podjela čuvanja: republike pokrivaju sve, dio ili ništa, a konfederacija plaća prva', () => {
  const all = split(BIG, [member(1e9)]);
  assert.deepEqual([all.federal, all.members, all.missing, all.missingFactories], [Math.round(BIG), Math.round(SMALL), 0, 0]);
  const part = split(0, [member(BIG)]);
  assert.deepEqual([part.federal, part.members, part.missing, part.missingFactories], [0, Math.round(BIG), Math.round(SMALL), 1]);
  assert.ok(part.missingJobs > 0);
  const none = split(0, [member(0)]);
  assert.deepEqual([none.members, none.missing, none.missingFactories], [0, none.total, 2]);
  assert.equal(all.total, none.total);
});

test('članica bez uključenog čuvanja nivoa ne plaća ništa, koliko god novca imala', () => {
  const result = split(0, [member(1e9, false)]);
  assert.deepEqual([result.members, result.missingFactories], [0, 2]);
});

const row = { key: 'industry', label: 'Industrija', balance: 100, mandatory: 0, share: 20, currentIncome: 0, previewIncome: null, minimumShare: 0 };
const entry = (federal, members, missing, missingFactories = missing ? 1 : 0) => ({ total: federal + members + missing, federal, members, missing, missingFactories, missingJobs: 0 });
const forecast = (current, extra = {}) => ({
  items: [], factoryKeep: 283733,
  confederationKeep: { keeps: true, ...current, byShare: Array.from({ length: 101 }, (_, percent) => (percent === 60 ? entry(270000, 1000, 0) : current)), passiveMembers: [], ...extra }
});

test('kartica kase konfederacije kaže ko plaća i upozorava samo kad nešto fali', () => {
  const covered = describePotCard(row, forecast(entry(15961, 267772, 0)));
  assert.deepEqual(covered.cover, { text: 'Čuvanje fabrika: konfederacija 15.961 EUR, republike oko 267.772 EUR', tone: 'quiet' });
  assert.equal(covered.factoryKeep, 0, 'stari zbir se za konfederaciju ne prikazuje');
  const short = describePotCard(row, forecast(entry(15961, 200000, 67772)));
  assert.equal(short.cover.tone, 'warn');
  assert.match(short.cover.text, /republike oko 200\.000 EUR, fali 67\.772 EUR$/);
  assert.match(describePotCard(row, forecast(entry(15961, 0, 267772))).cover.text, /republike ništa, fali 267\.772 EUR$/);
  assert.equal(describePotCard(row, forecast(entry(0, 0, 0))).cover.tone, 'quiet');
});

test('nacrt raspodjele uzima podjelu za svoj udio, a obična država i druge kase zadržavaju stari prikaz', () => {
  const data = forecast(entry(15961, 200000, 67772));
  const draft = describePotCard({ ...row, previewIncome: 5000, applied: 60, value: 60 }, data);
  assert.deepEqual([draft.confederationKeep.federal, draft.confederationKeep.share, draft.cover.tone], [270000, 60, 'quiet']);
  assert.equal(describePotCard({ ...row, key: 'education' }, data).cover.text, 'Nema dospjelih obaveza');
  const ordinary = describePotCard(row, { items: [], factoryKeep: 280000, confederationKeep: null });
  assert.deepEqual([ordinary.factoryKeep, ordinary.confederationKeep], [280000, null]);
  assert.match(ordinary.cover.text, /^Fabrike traže oko 280\.000 EUR po potezu, a biće 100 EUR$/);
});
