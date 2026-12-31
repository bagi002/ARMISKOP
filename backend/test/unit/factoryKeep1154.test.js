import assert from 'node:assert/strict';
import test from 'node:test';
import { listUnkeptFactories, resolveFactoryKeepPerTurn } from '../../../shared/government/factoryKeepPolicy.js';
import { describePotCard } from '../../../frontend/src/utils/stateMoneyStreamUi.js';

// Kasa Industrija bez novca: fabrike gube nivo i igra to kaže unaprijed (REQ-SW-1516, #1154).
const factory = (id, level, xp, extra = {}) => ({ id, name: `F${id}`, level, xp, engineerEffects: {}, xpPointCost: 300, decayReduction: 0, ...extra });

test('trošak čuvanja je pad XP-a puta cijena, uz inženjere održavanja; prvi nivo nema šta da izgubi', () => {
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
  near(resolveFactoryKeepPerTurn([factory(1, 4, 600), factory(2, 1, 50)]), 600 * 0.015 * 300);
  near(resolveFactoryKeepPerTurn([factory(1, 4, 600, { decayReduction: 0.5 })]), 600 * 0.0075 * 300);
});

test('bez novca su ugrožene sve fabrike na pragu, a novac prvo ide onoj sa više radnih mjesta', () => {
  const list = [factory(1, 3, 302), factory(2, 5, 1005), factory(3, 4, 900)];
  assert.deepEqual(listUnkeptFactories(list, 0).map((entry) => entry.factory.id), [2, 1], 'fabrika daleko od praga nije ugrožena');
  const [big] = listUnkeptFactories(list, 0);
  assert.ok(big.cost > 0 && big.jobs > 0);
  assert.deepEqual(listUnkeptFactories(list, big.cost).map((entry) => entry.factory.id), [1]);
  assert.deepEqual(listUnkeptFactories(list, 1e9), []);
});

test('kartica kase Industrija pokazuje koliko fabrike traže i upozorava kad udio ne stiže', () => {
  const row = { key: 'industry', balance: 192, mandatory: 0, currentIncome: 0, previewIncome: null };
  const forecast = { items: [], factoryKeep: 280000 };
  const card = describePotCard(row, forecast);
  assert.equal(card.cover.tone, 'warn');
  assert.match(card.cover.text, /^Fabrike traže oko 280\.000 EUR po potezu, a biće 192 EUR$/);
  assert.equal(describePotCard({ ...row, previewIncome: 300000 }, forecast).cover.tone, 'quiet', 'nacrt sa većim udjelom gasi upozorenje');
  assert.equal(describePotCard({ ...row, key: 'education' }, forecast).cover.text, 'Nema dospjelih obaveza');
  assert.equal(describePotCard(row, { items: [], factoryKeep: null }).cover.text, 'Nema dospjelih obaveza');
});
