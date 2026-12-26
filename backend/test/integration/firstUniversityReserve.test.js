import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// REQ-SW-758 (Issue #38): namjenska rezerva za prvi univerzitet i prioritetan priliv do cilja.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-uni-reserve-')), 'uni.sqlite');

const { initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { saveMandateOptionRow } = await import('../../src/repositories/government/mandateRepository.js');
const { ministryDesire } = await import('../../src/services/premier/budgetProposalService.js');
const { withFirstUniversityReserve } = await import('../../src/services/premier/firstUniversityReserveService.js');
const { BUDGET_KEYS } = await import('../../../shared/economy/index.js');
const {
  EDUCATION_DIRECTIVE_POLICY, planStateBudget, resolveFirstUniversityPriority, resolveFirstUniversityReserve
} = await import('../../../shared/government/index.js');

await initializeDatabase();
const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
const town = (universities = []) => ({
  id: 1, name: 'Sarajevo', stateId: 1, population: 200_000, isOccupied: false, ownSharePercent: 100, universities
});
const directive = (extra = {}) => EDUCATION_DIRECTIVE_POLICY.normalize({
  ...EDUCATION_DIRECTIVE_POLICY.applyStyle(EDUCATION_DIRECTIVE_POLICY.defaultDirective(), 'balanced'), enabled: true, ...extra
});
const reserveAt = (spare, mandate = directive(), cities = [town()]) => resolveFirstUniversityReserve({ cities, directive: mandate, spare });

function budget({ balance = 39_675, foreign = 0, military = {}, income = 141_000 } = {}) {
  const priority = resolveFirstUniversityPriority({ cities: [town()], directive: directive(), spare: balance });
  return planStateBudget({
    cycleTurns: 4, expectedIncome: income / 4, profile: 'economic', shares: { ...zero, industry: 100 },
    mandatoryNext: { ...zero, foreign: (income / 4) * (foreign / 100) }, balances: { ...zero, education: balance },
    proposals: {
      foreign: { desired: 0 }, military: { desired: 0, ...military },
      education: { desired: priority?.need ?? 0, priority }, industry: { desired: 400_000, invests: true }
    }
  });
}

test('rezerva usred stednje nije visak koji pokriva zelju', () => {
  const plan = budget();
  const education = plan.lines.find((line) => line.key === 'education');
  assert.equal(education.fromBalance, 0);
  assert.equal(education.desired, 160_325);
  assert.ok(plan.shares.education >= 50, `obrazovanje ${plan.shares.education}%`);
  assert.ok(!plan.notes.some((note) => note.startsWith('Želju već pokriva')));
  assert.ok(plan.notes.some((note) => note.includes('rezervisano 39.675 EUR od 200.000 EUR') && note.includes('fali još 160.325 EUR')));
});

test('u ratu obrazovanje zadrzava prednost, a vojska dobija ostatak', () => {
  const { shares } = budget({ military: { desired: 900_000, invests: true } });
  assert.ok(shares.education >= 50 && shares.military > 0, JSON.stringify(shares));
});

test('bez raspolozivog priliva rezerva se prenosi uz razlog', () => {
  assert.ok(budget({ foreign: 100 }).notes.some((note) => note.includes('bez nove uplate, priliv ide na obaveze; rezerva se prenosi')));
  assert.ok(budget({ income: 0 }).notes.some((note) => note.includes('bez nove uplate, nema priliva')));
});

test('cilj prati mandat; mandat koji ne moze graditi daje razlog, a univerzitet gasi rezervu', () => {
  assert.deepEqual(reserveAt(39_675), { target: 200_000, reserved: 39_675, missing: 160_325, blockedReason: null });
  assert.deepEqual([reserveAt(900_000).reserved, reserveAt(900_000).missing], [200_000, 0]);
  assert.match(reserveAt(10, directive({ budgetSharePercent: 10 })).blockedReason, /1\.500\.000 EUR/);
  assert.match(reserveAt(10, directive({ budgetSharePercent: 0 })).blockedReason, /ne dozvoljava trošenje/);
  assert.match(reserveAt(10, { ...directive(), enabled: false }).blockedReason, /nema mandat/);
  assert.equal(reserveAt(10, directive(), [town([{ id: 1, name: 'U', level: 1, xp: 0 }])]), null);
});

test('zelja ministra je ono sto fali i kad kasa predje priliv ciklusa', async () => {
  const { lastID: simulationId } = await run(
    "INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode) VALUES ('U', 1967, 1967, 1, 4, 'single');"
  );
  const { lastID: stateId } = await run(
    "INSERT INTO simulation_states (simulation_id, name, color, starting_budget, territories) VALUES (?, 'SR BiH', '#112233', 0, 10);", [simulationId]
  );
  await saveMandateOptionRow({ simulationId, stateId, post: 'education', optionKey: 'education.invest', enabled: true, params: directive(), turnNumber: 4 });
  const context = {
    presentedCities: [{ ...town(), stateId, factories: [] }],
    confederationMembers: new Map(), bonusMap: new Map(), compositions: new Map(), nationalityByState: new Map(), universities: []
  };
  const desire = await ministryDesire('education', context, stateId, 35_000, 1_400, 120_000, 0, 4, 60_000);
  assert.equal(desire.desired, 80_000);
  assert.ok(!desire.reasons.some((reason) => reason.includes('već pokriva')));
});

test('prikaz budzeta: rezervisano, fali i razlog; nestaje sa prvim univerzitetom', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const stateId = Number(game.states.find((state) => state.name === 'NR Slovenija').id);
  await run('DELETE FROM simulation_universities WHERE simulation_id = ?;', [id]);
  await saveMandateOptionRow({ simulationId: id, stateId, post: 'education', optionKey: 'education.invest', enabled: true, params: directive(), turnNumber: 0 });
  const present = async (share) => (await withFirstUniversityReserve(id, stateId, {
    expectedIncome: 10_000, categories: [{ key: 'education', balance: 50_000, mandatory: 0, share }]
  })).categories[0].universityReserve;
  assert.deepEqual(await present(10), { target: 200_000, reserved: 50_000, missing: 150_000, reason: null });
  assert.match((await present(0)).reason, /nema priliva/);
  await run(`INSERT INTO simulation_universities (simulation_id, city_id, name)
    SELECT simulation_id, id, 'Univerzitet' FROM simulation_cities WHERE simulation_id = ? AND state_id = ? LIMIT 1;`, [id, stateId]);
  assert.equal(await present(10), undefined);
});
