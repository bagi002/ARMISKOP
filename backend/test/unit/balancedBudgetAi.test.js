import assert from 'node:assert/strict';
import test from 'node:test';
import { BUDGET_KEYS } from '../../../shared/economy/index.js';
import {
  planStateBudget, resolveBudgetSituation, resolveMilitaryDesire, resolvePeaceThreat, resolveTuning, summarizeLaborMarket
} from '../../../shared/government/index.js';
import { GOAL_RUNNERS, createPlan } from '../../../shared/government/educationMinisterGoals.js';

// REQ-SW-715: uravnotezen AI budzet - kontinualna situacija, water-filling, visak svim civilnim, inercija.
const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
const proposals = (overrides) => ({ ...Object.fromEntries(BUDGET_KEYS.map((key) => [key, { desired: 0, reasons: [], invests: false }])), ...overrides });

test('situacija je kontinualna: nema skoka na pragu od 10% nezaposlenih', () => {
  const at = (percent) => resolveBudgetSituation({ labor: { residents: 1000, unemploymentPercent: percent } }).factors;
  assert.ok(Math.abs(at(9.9).infrastructure - at(10.1).infrastructure) < 0.01);
  assert.ok(at(90).industry > at(30).industry && at(30).industry > at(6).industry);
  assert.ok(at(90).infrastructure >= 0.6, 'infrastruktura se ne gasi ni pri ogromnoj nezaposlenosti');
  assert.ok(at(0).education > at(20).education, 'bez nezaposlenih obrazovanje dobija vise');
  assert.equal(resolveBudgetSituation({ universities: 0 }).factors.education, 1.15);
});

test('BALKANIKA KF: ogromna zelja industrije ne guta budzet (water-filling po tezini)', () => {
  const situation = resolveBudgetSituation({ labor: { residents: 1000, unemploymentPercent: 92 } });
  const plan = planStateBudget({
    cycleTurns: 4, expectedIncome: 1_237_000, profile: 'economic', situation,
    shares: { ...zero, military: 12, industry: 6, infrastructure: 82 },
    mandatoryNext: zero, balances: { ...zero, education: 178_000, industry: 147_000, infrastructure: 70_000, military: 288_000 },
    proposals: proposals({
      military: { desired: 890_000, reasons: [], invests: false },
      education: { desired: 450_000, reasons: [], invests: true },
      industry: { desired: 8_400_000, reasons: [], invests: true },
      infrastructure: { desired: 1_350_000, reasons: [], invests: true }
    })
  });
  assert.ok(plan.shares.industry > plan.shares.infrastructure, 'nezaposlenost: industrija vodi');
  assert.ok(plan.shares.industry <= 70, `industrija ${plan.shares.industry}% ne smije uzeti skoro sve`);
  assert.ok(plan.shares.infrastructure >= 8, `infrastruktura ${plan.shares.infrastructure}% ne pada na nulu`);
  assert.ok(plan.shares.education >= 5, `obrazovanje ${plan.shares.education}% dobija dio`);
  assert.ok(plan.shares.military >= 8, `vojska ${plan.shares.military}% dobija dio`);
});

test('visak priliva dobija i civilno ministarstvo koje ne ulaze, ali manje', () => {
  const plan = planStateBudget({
    cycleTurns: 4, expectedIncome: 100_000, profile: 'balanced', shares: { ...zero, industry: 50, infrastructure: 50 },
    mandatoryNext: zero, balances: zero,
    proposals: proposals({
      industry: { desired: 40_000, reasons: [], invests: true },
      infrastructure: { desired: 40_000, reasons: [], invests: false }
    })
  });
  assert.ok(plan.shares.infrastructure > 10, `infrastruktura ${plan.shares.infrastructure}%`);
  assert.ok(plan.shares.industry > plan.shares.infrastructure);
});

test('inercija: posle prvog ciklusa procenat se mijenja postepeno, kasa bez zelje pada odmah', () => {
  const input = {
    cycleTurns: 4, expectedIncome: 100_000, profile: 'balanced', shares: { ...zero, industry: 10, infrastructure: 80, military: 10 },
    mandatoryNext: zero, balances: zero,
    proposals: proposals({
      industry: { desired: 300_000, reasons: [], invests: true },
      infrastructure: { desired: 60_000, reasons: [], invests: true }
    })
  };
  const sudden = planStateBudget(input);
  const gradual = planStateBudget({ ...input, inertia: true });
  assert.ok(gradual.shares.infrastructure > sudden.shares.infrastructure);
  assert.ok(gradual.shares.industry < sudden.shares.industry);
  assert.equal(gradual.shares.military, 0, 'vojska bez zelje ne zadrzava procenat');
  assert.ok(gradual.notes.some((note) => note.includes('Postepena promjena')));
});

test('ministar odbrane u miru prati prijetnju susjeda', () => {
  assert.equal(resolvePeaceThreat({ ownPoints: 100, neighbors: [{ relation: 30, points: 500 }] }).factor, 0.9);
  const threat = resolvePeaceThreat({ ownPoints: 100, neighbors: [{ relation: -60, points: 200 }] });
  assert.ok(threat.factor > 1.2 && threat.hostileCount === 1);
  const calm = resolveMilitaryDesire({ fill: 1000, cap: 10_000, threatFactor: 0.9 });
  const tense = resolveMilitaryDesire({ fill: 1000, cap: 10_000, threatFactor: threat.factor });
  assert.ok(tense.desired > calm.desired);
  // U ratu se prijetnja ne mijesa sa ratnim faktorom.
  assert.equal(resolveMilitaryDesire({ fill: 1000, cap: 10_000, atWar: true, threatFactor: 0.9 }).desired, 1350);
});

test('premijer: drzava bez univerziteta ne drzi obrazovanje na Cuvaru, labavo trziste ne gasi infrastrukturu', () => {
  const slack = summarizeLaborMarket([{ id: 1, employed: 100, unemployed: 900, jobCapacity: 100, factories: [] }]);
  const tuning = resolveTuning('militaristic', slack, 0);
  assert.equal(tuning.styles.education, 'balanced');
  assert.notEqual(resolveTuning('economic', slack, 3).styles.infrastructure, 'keeper');
  assert.equal(resolveTuning('militaristic', slack, 2).styles.education, 'keeper');
});

test('ministar obrazovanja gradi prvi univerzitet i u gradu ispod praga', () => {
  const directive = { goals: [], excludedCityIds: [], priorityCityIds: [], skipOccupied: true, maxPerUniversity: 0 };
  const cities = [{ id: 1, name: 'Mali', population: 12_000, universities: [] }, { id: 2, name: 'Manji', population: 8_000, universities: [] }];
  const plan = createPlan(cities, directive, 1_000_000);
  GOAL_RUNNERS.new_university(plan, { key: 'new_university', threshold: 30_000 });
  assert.deepEqual(plan.actions.map((action) => action.cityName), ['Mali']);
});
