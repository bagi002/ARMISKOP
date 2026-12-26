import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMoneyStream, describePotCard } from '../../../frontend/src/utils/stateMoneyStreamUi.js';
import { describeBudgetDraft } from '../../../frontend/src/utils/stateBudgetDeskUi.js';
import { buildSettlementEntries, resolveDeskSettlement } from '../../../frontend/src/utils/stateSettlementDeskUi.js';

// REQ-SW-1425 (Issue #1013): slika toka novca i kase kao kartice.
const categories = [['military', 40, 100, 900], ['education', 10, 500, 50], ['industry', 30, 0, 0], ['infrastructure', 10, 0, 0], ['foreign', 10, 700, 160]]
  .map(([key, share, balance, mandatory]) => ({ key, label: key, share, balance, mandatory, minimumShare: 0 }));
const record = {
  state: { budget: 1300 }, budgets: { expectedIncome: 1000, categories },
  incomeForecast: { total: 1000, items: [{ key: 'city_tax', label: 'Porez', amount: 700 }, { key: 'territory_income', label: 'Teritorija', amount: 300 }] },
  obligations: { total: 1110, items: [{ key: 'soldier_salary', label: 'Plate', amount: 899 }, { key: 'army_upkeep', label: 'Održavanje', amount: 1 },
    { key: 'university_upkeep', label: 'Univerziteti', amount: 50 }, { key: 'un_tax', label: 'UN', amount: 160, isEstimate: true }] },
  ministerForecast: { total: 350, items: [{ key: 'industry', label: 'Industrija', amount: 290 }, { key: 'education', label: 'Obrazovanje', amount: 60 }] }
};
const cardsOf = (shares = {}) => describeBudgetDraft(record.budgets, Object.fromEntries(categories.map(({ key, share }) => [key, String(shares[key] ?? share)])))
  .rows.map((row) => describePotCard(row, record.ministerForecast));
const total = (bands, side, field = null, value = null) => bands.filter((band) => band.side === side && (!field || band[field] === value)).reduce((sum, band) => sum + band.amount, 0);

test('zbir traka je jednak prilivima i plaćanjima iz računice, i za nacrt i bez kasa', () => {
  const entries = buildSettlementEntries(record);
  const settlement = resolveDeskSettlement(record);
  for (const rows of [cardsOf(), cardsOf({ military: 60, industry: 10 }), []]) {
    const { bands, inflow, outflow } = buildMoneyStream({ entries, rows, ministerForecast: record.ministerForecast });
    assert.ok(Math.abs(total(bands, 'in') - settlement.inflow) < 1e-6);
    assert.ok(Math.abs(total(bands, 'out') - settlement.outflow) < 1e-6);
    assert.deepEqual([inflow, outflow], [settlement.inflow, settlement.outflow]);
  }
});

test('plaćanje ide iz svoje kase, debljina je srazmjerna, a redovi se ne preklapaju', () => {
  const stream = buildMoneyStream({ entries: buildSettlementEntries(record), rows: cardsOf(), ministerForecast: record.ministerForecast });
  assert.equal(total(stream.bands, 'out', 'pot', 'military'), 900);
  assert.equal(total(stream.bands, 'out', 'pot', 'education'), 110, 'održavanje i ulaganje ministra');
  assert.equal(total(stream.bands, 'in', 'pot', 'military'), 400);
  const ratios = stream.bands.map(({ size, amount }) => size / amount);
  assert.ok(Math.max(...ratios) - Math.min(...ratios) < 1e-9, 'ista razmjera u cijeloj slici');
  assert.deepEqual(stream.payments.map(({ label }) => label)[0], 'Plate', 'najveće plaćanje je prvo');
  for (const column of [stream.incomes, stream.pots, stream.payments]) {
    column.forEach((box, index) => {
      assert.ok(box.size >= 30 && box.top >= -1e-6 && box.top + box.size <= stream.height + 1e-6);
      if (index) assert.ok(box.top >= column[index - 1].top + column[index - 1].size);
    });
  }
  const many = { income: [], expense: Array.from({ length: 20 }, (_, index) => ({ id: `e${index}`, key: 'un_tax', amount: index + 1 })) };
  assert.ok(buildMoneyStream({ entries: many, rows: cardsOf() }).height > 600, 'mnogo stavki povećava sliku umjesto da se preklapaju');
});

test('kartica kaže promjenu, manjak i koliko poteza kasa plaća obaveze', () => {
  const byKey = (cards) => Object.fromEntries(cards.map((card) => [card.key, card]));
  const cards = byKey(cardsOf());
  assert.deepEqual([cards.military.after, cards.military.change, cards.military.isShort], [-400, -500, true]);
  assert.match(cards.military.cover.text, /Nedostaje 400 EUR/);
  assert.equal(cards.foreign.cover.text, 'Plaća obaveze još 11 poteza');
  assert.equal(cards.education.cover.text, 'Priliv pokriva obaveze');
  assert.equal(cards.industry.cover.text, 'Nema dospjelih obaveza');
  assert.equal(cards.industry.after, 10, 'planirano ulaganje je oduzeto');
  assert.equal(byKey(cardsOf({ industry: 10, military: 60 })).industry.after, 0, 'ministar ne troši više nego što kasa ima');
  const sum = Object.values(cards).reduce((all, card) => all + card.after, 0);
  assert.equal(sum, resolveDeskSettlement(record).after, 'zbir kasa poslije obračuna je isti kao u računici');
});
