import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// REQ-SW-736 (Issue #27): premijer daje prednost obrazovanju dok drzava stedi za prvi univerzitet.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-first-uni-')), 'uni.sqlite');

const { initializeDatabase, run } = await import('../../src/config/database.js');
const { saveMandateOptionRow } = await import('../../src/repositories/government/mandateRepository.js');
const { loadPremierWorld } = await import('../../src/services/premier/premierWorldService.js');
const { loadMinisterOffers } = await import('../../src/services/premier/offers/ministerOfferService.js');
const { BUDGET_KEYS } = await import('../../../shared/economy/index.js');
const {
  EDUCATION_DIRECTIVE_POLICY, EMPTY_OFFER, buildOffer, planMinistry, planValueBudget, resolveFirstUniversityPriority
} = await import('../../../shared/government/index.js');

const COST = 150_000;
const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
const sumShares = (shares) => BUDGET_KEYS.reduce((sum, key) => sum + shares[key], 0);
const town = (universities = [], extra = {}) => ({
  id: 1, name: 'Ljubljana', stateId: 1, population: 200_000, isOccupied: false, ownSharePercent: 100, universities, ...extra
});
const directive = (extra = {}) => EDUCATION_DIRECTIVE_POLICY.normalize({
  ...EDUCATION_DIRECTIVE_POLICY.applyStyle(EDUCATION_DIRECTIVE_POLICY.defaultDirective(), 'balanced'), enabled: true, ...extra
});
const priorityAt = (spare, cities = [town()], mandate = directive()) => resolveFirstUniversityPriority({ cities, directive: mandate, spare });

const noOffers = () => Object.fromEntries(BUDGET_KEYS.map((key) => [key, EMPTY_OFFER]));

// SR Slovenija: doprinos KF uzima 91% priliva, a industrija nudi mnogo vise nego sto ima novca.
function memberBudget({ foreign = 91, balance = 36_000, priority = priorityAt(balance), shares, first = true } = {}) {
  const incomeCycle = 141_000;
  return planValueBudget({
    cycleTurns: 4, expectedIncome: incomeCycle / 4, profile: 'economic', first,
    shares: shares ?? { ...zero, foreign: 93, industry: 5, education: 1, infrastructure: 1 },
    mandatoryNext: { ...zero, foreign: (incomeCycle / 4) * (foreign / 100) },
    balances: { ...zero, education: balance },
    offers: { ...noOffers(), industry: buildOffer([{ cost: 400_000, value: 2_000_000, what: 'fabrike' }]) },
    priorities: { education: priority }
  });
}

test('clanica sa 91% doprinosa: obrazovanje cuva ustedu i dobija pola slobodnog novca', () => {
  const before = memberBudget({ priority: null });
  const plan = memberBudget();
  assert.equal(before.shares.education, 0, 'bez prednosti novac ide najvrednijoj ponudi');
  assert.ok(before.transfers.some((move) => move.from === 'education'), 'bez prednosti se i usteda prenosi');
  assert.ok(plan.shares.education >= 4, `obrazovanje ${plan.shares.education}%`);
  assert.ok(!plan.transfers.some((move) => move.from === 'education'), 'namjenska usteda ostaje');
  assert.ok(plan.shares.industry >= 3, JSON.stringify(plan.shares));
  assert.ok(plan.shares.foreign >= 91, 'obavezno je pokriveno prvo');
  assert.equal(sumShares(plan.shares), 100);
  assert.ok(plan.notes.some((note) => note.includes('Prednost: Obrazovanje') && note.includes('prvi univerzitet')));
});

test('zbir je 100 i obavezno je netaknuto za svaki ostatak priliva, i najmanji', () => {
  for (let foreign = 0; foreign <= 100; foreign += 1) {
    const { shares, amounts, available } = memberBudget({ foreign });
    assert.equal(sumShares(shares), 100, `doprinos ${foreign}%`);
    assert.ok(BUDGET_KEYS.every((key) => Number.isInteger(shares[key]) && shares[key] >= 0));
    assert.ok(shares.foreign >= foreign, `doprinos ${foreign}% dobio ${shares.foreign}%`);
    assert.ok(amounts.education >= Math.min(200_000, 36_000 + (available - 36_000) / 2) - 1, `obrazovanje ${amounts.education} od ${available}`);
  }
});

test('prednost ne zavisi od ranijih procenata', () => {
  const starts = [{ foreign: 93, industry: 5, education: 1, infrastructure: 1 }, { foreign: 99, industry: 1 }, { industry: 100 }, { military: 100 }];
  for (const start of starts) {
    const { shares } = memberBudget({ first: false, shares: { ...zero, ...start } });
    assert.ok(shares.education >= 4, `obrazovanje ${shares.education}% iz ${JSON.stringify(start)}`);
    assert.ok(shares.foreign >= 91, JSON.stringify(shares));
    assert.equal(sumShares(shares), 100);
  }
});

test('prednost traje dok ministar stvarno ne moze platiti i prestaje kad skupi novac', () => {
  // Uravnotezen mandat trosi 75% kase, pa za 150.000 treba 200.000 u kasi.
  assert.equal(priorityAt(36_000).need, 164_000);
  assert.equal(priorityAt(160_000).need, 40_000);
  assert.equal(priorityAt(200_000), null);
  const builds = (pot) => planMinistry('education', { pot, upkeep: 0, cities: [town()] }, directive())
    .actions.some((action) => action.type === 'build' && action.cost === COST);
  assert.equal(builds(199_000), false);
  assert.equal(builds(200_000), true);
  // Usred stednje (#38: kasa "pokriva" zelju) prednost i dalje radi.
  assert.ok(memberBudget({ balance: 120_000 }).shares.education >= 4);
});

test('bogata drzava: prednost trazi samo koliko fali, ne pola budzeta', () => {
  const plan = planValueBudget({
    cycleTurns: 4, expectedIncome: 1_000_000, profile: 'economic', shares: { ...zero, industry: 100 }, mandatoryNext: zero,
    balances: { ...zero, education: 160_000 }, offers: { ...noOffers(), industry: buildOffer([{ cost: 9_000_000, value: 30_000_000, what: 'fabrike' }]) },
    priorities: { education: priorityAt(160_000) }
  });
  assert.equal(plan.amounts.education, 200_000);
  assert.equal(plan.shares.education, 1);
  assert.equal(plan.shares.industry, 99);
});

test('prednosti nema: postoji univerzitet, mandat ga ne gradi ili nema grada', () => {
  assert.equal(priorityAt(0, [town([{ id: 1, name: 'UL', level: 1, xp: 0 }]), town([], { id: 2 })]), null);
  assert.equal(priorityAt(0, [town([], { isOccupied: true })]), null);
  assert.equal(priorityAt(0, [town()], directive({ budgetSharePercent: 0 })), null);
  assert.equal(priorityAt(0, [town()], directive({ budgetSharePercent: 10 })), null);
  assert.equal(priorityAt(0, [town()], EDUCATION_DIRECTIVE_POLICY.applyStyle(directive(), 'keeper')), null);
});

test('predlog ministra obrazovanja nosi prednost do odluke premijera', async () => {
  await initializeDatabase();
  const simulation = Number((await run(
    "INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode) VALUES ('U', 1967, 1967, 1, 4, 'single');"
  )).lastID);
  const stateId = Number((await run(
    'INSERT INTO simulation_states (simulation_id, name, color, starting_budget, territories) VALUES (?, ?, ?, 0, 10);',
    [simulation, 'SR Slovenija', '#112233']
  )).lastID);
  await saveMandateOptionRow({
    simulationId: simulation, stateId, post: 'education', optionKey: 'education.invest', enabled: true, params: directive(), turnNumber: 4
  });
  const context = {
    presentedCities: [{ ...town(), stateId, factories: [] }],
    confederationMembers: new Map(), bonusMap: new Map(), compositions: new Map(), nationalityByState: new Map(), universities: []
  };
  const report = await loadMinisterOffers({
    world: await loadPremierWorld(simulation, stateId), env: { neighbors: [], own: 0, allied: 0, rivals: [] }, context,
    expectedIncome: 35_250, cycleTurns: 4, balances: { ...zero, education: 36_000 }, mandatoryNext: zero, incoming: zero, armyUpkeep: 0
  });
  assert.equal(report.priorities.education?.need, 164_000);
  assert.ok(memberBudget({ priority: report.priorities.education }).shares.education >= 4);
});
