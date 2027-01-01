import assert from 'node:assert/strict';
import test from 'node:test';
import { BUDGET_KEYS } from '../../../shared/economy/index.js';
import {
  EMPTY_OFFER, allocateByValue, buildOffer, planValueBudget, resolveReserveValue, resolveTrust, skipSpent
} from '../../../shared/government/index.js';

// REQ-SW-1526, REQ-SW-1527: premijer bira ponude po vrijednosti jednog EUR, bez propisanih udjela kasa.
const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
const offersOf = (given) => Object.fromEntries(BUDGET_KEYS.map((key) => [key, given[key] ? buildOffer(given[key]) : EMPTY_OFFER]));
const steps = (count, cost, perEuro, what = 'projekat') => Array.from({ length: count }, (_, index) => ({ cost, value: cost * perEuro * (1 - index / (count * 2)), what }));
const budget = (given, extra = {}) => planValueBudget({
  cycleTurns: 4, expectedIncome: 25_000, profile: 'balanced', shares: { ...zero, industry: 50, education: 50 }, balances: zero,
  mandatoryNext: zero, offers: offersOf(given), first: true, ...extra
});
const total = (shares) => BUDGET_KEYS.reduce((sum, key) => sum + shares[key], 0);

test('novac ide ponudi koja po EUR vrijedi vise, a zbir je uvijek 100', () => {
  const plan = budget({ industry: steps(10, 20_000, 6), infrastructure: steps(10, 20_000, 3) });
  assert.ok(plan.amounts.industry > plan.amounts.infrastructure);
  assert.equal(total(plan.shares), 100);
  const swapped = budget({ industry: steps(10, 20_000, 3), infrastructure: steps(10, 20_000, 6) });
  assert.ok(swapped.amounts.infrastructure > swapped.amounts.industry);
});

test('nijedna kasa nema najmanji ni najveci udio', () => {
  const plan = budget({ military: steps(10, 20_000, 30) });
  assert.ok(plan.shares.military > 90, `vojska ${plan.shares.military}%`);
  assert.equal(plan.shares.education, 0);
  assert.equal(budget({ education: steps(10, 20_000, 30) }).shares.military, 0);
});

test('obaveze idu prije ponuda, i kada ih prihod jedva pokriva', () => {
  const plan = budget({ industry: steps(10, 20_000, 9) }, { mandatoryNext: { ...zero, military: 15_000, education: 5_000 } });
  assert.ok(plan.shares.military >= 60 && plan.shares.education >= 20, JSON.stringify(plan.shares));
  assert.equal(plan.available, 20_000);
  const broke = budget({ industry: steps(10, 20_000, 9) }, { mandatoryNext: { ...zero, military: 30_000 } });
  assert.equal(broke.amounts.industry, 0);
  assert.equal(total(broke.shares), 100);
});

test('rezerva vrijedi mnogo kad je prazna, a malo kad je puna, pa novac ne stoji', () => {
  assert.ok(resolveReserveValue(0, 10_000) > 1);
  assert.ok(resolveReserveValue(50_000, 10_000) < 0.05);
  const withDebts = budget({ industry: steps(10, 20_000, 1.1) }, { mandatoryNext: { ...zero, military: 10_000 } });
  assert.ok(withDebts.reserve > 0, 'uz obaveze dio ostaje u rezervi');
  const rich = budget({ industry: steps(60, 20_000, 1.1) }, { mandatoryNext: { ...zero, military: 10_000 }, balances: { ...zero, foreign: 800_000 } });
  assert.ok(rich.transfers.some((move) => move.from === 'foreign' && move.to === 'industry'), JSON.stringify(rich.transfers));
  assert.ok(rich.reserve < 400_000, `rezerva ${rich.reserve}`);
});

test('novac koji ministar ne moze korisno potrositi vraca se u rezervu, a novac vojski ostaje vojskama', () => {
  const plan = budget({ industry: steps(2, 10_000, 5) }, { balances: { ...zero, education: 300_000, military: 90_000 }, held: { military: 90_000 } });
  assert.ok(plan.transfers.some((move) => move.from === 'education' && move.to === 'foreign'));
  assert.ok(!plan.transfers.some((move) => move.from === 'military'));
  assert.ok(plan.amounts.military >= 90_000, 'novac koji je vec kod vojski racuna se kao vojni');
});

test('profil pomjera vrijednost, ali dobra ponuda prolazi kod svake vlade', () => {
  const given = { education: steps(10, 20_000, 3), military: steps(10, 20_000, 3) };
  const soldier = budget(given, { profile: 'militaristic' });
  const builder = budget(given, { profile: 'developmental' });
  assert.ok(soldier.amounts.military > builder.amounts.military);
  const great = budget({ education: steps(10, 20_000, 12), military: steps(10, 20_000, 3) }, { profile: 'militaristic' });
  assert.ok(great.amounts.education > great.amounts.military);
});

test('nagli skok kase vrijedi manje nego postepen rast', () => {
  const given = { industry: steps(10, 20_000, 3), infrastructure: steps(10, 20_000, 2.5) };
  const calm = budget(given, { first: false, shares: { ...zero, infrastructure: 100 } });
  assert.ok(calm.amounts.infrastructure > budget(given).amounts.infrastructure);
});

test('ministar bez mandata zadrzava svoj novac, a odbijena ponuda ima razlog', () => {
  const plan = budget({ industry: steps(10, 20_000, 6) }, { kept: { education: 30_000 } });
  assert.ok(plan.amounts.education >= 29_999);
  const line = budget({ industry: steps(10, 20_000, 6), infrastructure: steps(2, 20_000, 0.2, 'parkovi') }).lines.find((entry) => entry.key === 'infrastructure');
  assert.equal(line.approved, 0);
  assert.ok(line.reasons.some((reason) => reason.includes('odbijeno: parkovi')), line.reasons.join(' | '));
});

test('savezni ministar ne nudi ono sto su republike vec platile', () => {
  const offer = buildOffer(steps(3, 10_000, 4));
  assert.equal(skipSpent(offer, 10_000).steps.length, 2);
  assert.equal(skipSpent(offer, 1e9).steps.length, 0);
  assert.ok(Math.abs(skipSpent(offer, 5_000).spend.at(-1) - 25_000) < 1e-6);
});

test('pamcenje: neispunjena obecanja smanjuju povjerenje, ispunjena ga vracaju', () => {
  const missed = resolveTrust([{ promised: 100, achieved: 20 }, { promised: 100, achieved: 10 }]);
  assert.ok(missed < 1);
  assert.equal(resolveTrust([{ promised: 100, achieved: 100 }]), 1);
  assert.ok(resolveTrust([{ promised: 100, achieved: 200 }]) > 1);
  assert.equal(resolveTrust([]), 1, 'novi ministar pocinje sa punim povjerenjem');
  const given = { industry: steps(10, 20_000, 3), infrastructure: steps(10, 20_000, 3) };
  const plan = budget(given, { trust: { industry: missed } });
  assert.ok(plan.amounts.infrastructure > plan.amounts.industry);
});

test('projekat koji vrijedi tek u cjelini nije zanemaren', () => {
  const offers = { a: buildOffer([{ cost: 50, value: 0 }, { cost: 50, value: 400 }]), b: buildOffer([{ cost: 100, value: 300 }]) };
  const result = allocateByValue({ available: 100, obligations: 0, offers });
  assert.ok(result.amounts.a > 95, JSON.stringify(result.amounts));
});

test('dobra ulaganja bez novca su potreba za kreditom, a vojska nije', () => {
  const plan = budget({ industry: steps(20, 20_000, 6), military: steps(20, 20_000, 6) });
  assert.ok(plan.capital > 100_000, `kapital ${plan.capital}`);
  assert.equal(budget({ military: steps(20, 20_000, 6) }).capital, 0);
});
