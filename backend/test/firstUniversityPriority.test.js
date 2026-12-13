import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// REQ-SW-736 (Issue #27): premijer daje prednost obrazovanju dok drzava stedi za prvi univerzitet.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-first-uni-')), 'uni.sqlite');

const { initializeDatabase, run } = await import('../src/config/database.js');
const { saveMandateOptionRow } = await import('../src/repositories/government/mandateRepository.js');
const { ministryDesire } = await import('../src/services/premier/budgetProposalService.js');
const { BUDGET_KEYS } = await import('../../shared/economy/index.js');
const {
  EDUCATION_DIRECTIVE_POLICY, planMinistry, planStateBudget, resolveFirstUniversityPriority
} = await import('../../shared/government/index.js');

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

// SR Slovenija, potez 42: doprinos KF uzima 91% priliva, industrija ima tezinu 2.7, obrazovanje 0.92.
function memberBudget({ foreign = 91, balance = 36_000, priority = priorityAt(balance), military = {}, inertia = false, shares } = {}) {
  const incomeCycle = 141_000;
  return planStateBudget({
    cycleTurns: 4, expectedIncome: incomeCycle / 4, profile: 'economic', inertia,
    shares: shares ?? { ...zero, foreign: 93, industry: 5, education: 1, infrastructure: 1 },
    mandatoryNext: { ...zero, foreign: (incomeCycle / 4) * (foreign / 100) },
    balances: { ...zero, education: balance },
    situation: { factors: { industry: 1.5, infrastructure: 0.65, education: 1.15 }, reasons: [] },
    proposals: {
      foreign: { desired: 0 },
      military: { desired: 0, invests: false, ...military },
      education: { desired: Math.max(0, incomeCycle - balance), invests: false, priority },
      industry: { desired: 400_000, invests: true },
      infrastructure: { desired: 100_000, invests: true }
    }
  });
}

test('clanica sa 95% doprinosa: obrazovanje dobija pola ostatka, ostali nisu na nuli', () => {
  const before = memberBudget({ priority: null }).shares;
  const plan = memberBudget();
  assert.ok(before.education <= 2, `bez prednosti ${before.education}%`);
  assert.ok(plan.shares.education >= 4, `obrazovanje ${plan.shares.education}%`);
  assert.ok(plan.shares.industry >= 3 && plan.shares.infrastructure >= 1, JSON.stringify(plan.shares));
  assert.ok(plan.shares.foreign >= 91, 'obavezno je pokriveno prvo');
  assert.equal(sumShares(plan.shares), 100);
  assert.ok(plan.notes.some((note) => note.includes('Prednost: Obrazovanje') && note.includes('prvi univerzitet')));
});

test('zbir je 100 i obavezno je netaknuto za svaki ostatak priliva, i najmanji', () => {
  for (let foreign = 0; foreign <= 100; foreign += 1) {
    for (const inertia of [false, true]) {
      const { shares, lines } = memberBudget({ foreign, inertia });
      const mandatory = lines.find((line) => line.key === 'foreign').mandatory;
      const remaining = 100 - Math.ceil((mandatory / 141_000) * 100);
      assert.equal(sumShares(shares), 100, `doprinos ${foreign}%`);
      assert.ok(lines.every((line) => Number.isInteger(line.share) && line.share >= 0));
      assert.ok(shares.foreign >= foreign, `doprinos ${foreign}% dobio ${shares.foreign}%`);
      if (remaining >= 2) assert.ok(shares.industry >= 1, `industrija na nuli pri ostatku ${remaining}%`);
      assert.ok(shares.education >= remaining / 2, `obrazovanje ${shares.education}% od ${remaining}%, inercija ${inertia}`);
      if (!inertia) assert.ok(shares.education <= Math.ceil(remaining / 2) + 1, `obrazovanje ${shares.education}% od ${remaining}%`);
    }
  }
});

test('redovni ciklus: inercija i korekcija minimuma ne spustaju dodijeljeni udio ispod prednosti', () => {
  const starts = [{ foreign: 93, industry: 5, education: 1, infrastructure: 1 }, { foreign: 99, industry: 1 }, { industry: 100 }, { military: 100 }];
  for (const start of starts) {
    const { shares, lines, notes } = memberBudget({ inertia: true, shares: { ...zero, ...start } });
    assert.ok(shares.education >= 5, `obrazovanje ${shares.education}% iz ${JSON.stringify(start)}`);
    assert.equal(lines.find((line) => line.key === 'education').share, shares.education);
    assert.ok(shares.foreign >= 91 && shares.industry >= 1, JSON.stringify(shares));
    assert.equal(sumShares(shares), 100);
    assert.ok(notes.some((note) => note.includes('Prednost: Obrazovanje dobija najmanje 5%')));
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
  const plan = planStateBudget({
    cycleTurns: 4, expectedIncome: 1_000_000, profile: 'economic', shares: { ...zero, industry: 100 },
    mandatoryNext: zero, balances: { ...zero, education: 160_000 },
    proposals: { education: { desired: 0, priority: priorityAt(160_000) }, industry: { desired: 9_000_000, invests: true } }
  });
  assert.equal(plan.shares.education, 1);
  assert.equal(plan.shares.industry, 99);
});

test('prednosti nema: postoji univerzitet, mandat ga ne gradi, nema grada ili vojska ulaze visak', () => {
  assert.equal(priorityAt(0, [town([{ id: 1, name: 'UL', level: 1, xp: 0 }]), town([], { id: 2 })]), null);
  assert.equal(priorityAt(0, [town([], { isOccupied: true })]), null);
  assert.equal(priorityAt(0, [town()], directive({ budgetSharePercent: 0 })), null);
  assert.equal(priorityAt(0, [town()], directive({ budgetSharePercent: 10 })), null);
  assert.equal(priorityAt(0, [town()], EDUCATION_DIRECTIVE_POLICY.applyStyle(directive(), 'keeper')), null);
  const war = { desired: 100_000, invests: true };
  assert.deepEqual(memberBudget({ military: war }).shares, memberBudget({ military: war, priority: null }).shares);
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
  const desire = await ministryDesire('education', context, stateId, 35_000, 1_400, 36_000, 0, 4, 141_000);
  assert.equal(desire.priority?.need, 164_000);
  assert.ok(memberBudget({ priority: desire.priority }).shares.education >= 4);
});
