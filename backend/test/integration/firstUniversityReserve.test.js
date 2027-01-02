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
const { withFirstUniversityReserve } = await import('../../src/services/premier/firstUniversityReserveService.js');
const { BUDGET_KEYS } = await import('../../../shared/economy/index.js');
const {
  EDUCATION_DIRECTIVE_POLICY, EMPTY_OFFER, buildOffer, planValueBudget, resolveFirstUniversityPriority, resolveFirstUniversityReserve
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

function budget({ balance = 39_675, foreign = 0, military = 0, income = 141_000 } = {}) {
  const priority = resolveFirstUniversityPriority({ cities: [town()], directive: directive(), spare: balance });
  const offers = Object.fromEntries(BUDGET_KEYS.map((key) => [key, EMPTY_OFFER]));
  offers.industry = buildOffer([{ cost: 400_000, value: 800_000, what: 'fabrike' }]);
  if (military > 0) offers.military = buildOffer([{ cost: military, value: military * 10, what: 'rat' }]);
  return planValueBudget({
    cycleTurns: 4, expectedIncome: income / 4, profile: 'economic', shares: { ...zero, industry: 100 }, first: true, offers,
    mandatoryNext: { ...zero, foreign: (income / 4) * (foreign / 100) }, balances: { ...zero, education: balance }, priorities: { education: priority }
  });
}

test('rezerva usred stednje ostaje namjenska i dobija novu uplatu', () => {
  const plan = budget();
  assert.ok(plan.amounts.education >= 39_675 + 141_000 / 2 - 1, `obrazovanje ${plan.amounts.education}`);
  assert.ok(plan.shares.education >= 50, `obrazovanje ${plan.shares.education}%`);
  assert.ok(plan.notes.some((note) => note.includes('rezervisano 39.675 EUR od 200.000 EUR') && note.includes('fali još 160.325 EUR')));
});

test('u ratu obrazovanje zadrzava prednost, a vojska dobija ostatak', () => {
  const { shares } = budget({ military: 900_000 });
  assert.ok(shares.education >= 50 && shares.military > 0, JSON.stringify(shares));
});

test('bez raspolozivog priliva rezerva se prenosi uz razlog', () => {
  assert.ok(budget({ foreign: 100 }).notes.some((note) => note.includes('bez nove uplate, priliv ide na obaveze; rezerva se prenosi')));
  assert.ok(budget({ income: 0 }).notes.some((note) => note.includes('bez nove uplate')));
  assert.deepEqual(budget({ income: 0 }).transfers, [], 'usteda se ne prenosi');
});

test('cilj prati mandat; mandat koji ne moze graditi daje razlog, a univerzitet gasi rezervu', () => {
  assert.deepEqual(reserveAt(39_675), { target: 200_000, reserved: 39_675, missing: 160_325, blockedReason: null });
  assert.deepEqual([reserveAt(900_000).reserved, reserveAt(900_000).missing], [200_000, 0]);
  assert.match(reserveAt(10, directive({ budgetSharePercent: 10 })).blockedReason, /1\.500\.000 EUR/);
  assert.match(reserveAt(10, directive({ budgetSharePercent: 0 })).blockedReason, /ne dozvoljava trošenje/);
  assert.match(reserveAt(10, { ...directive(), enabled: false }).blockedReason, /nema mandat/);
  assert.equal(reserveAt(10, directive(), [town([{ id: 1, name: 'U', level: 1, xp: 0 }])]), null);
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
