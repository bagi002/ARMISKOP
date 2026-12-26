import assert from 'node:assert/strict';
import test from 'node:test';
import { all, buildWarScenario, createState, removeTemporaryDatabase, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

const { createUnImfLoanRecord, createUnResolutionRecord, voteUnResolutionRecord, withdrawUnImfLoanRecord } = await import(
  '../../src/services/simulationUnService.js'
);
const { readUnImfLoans } = await import('../../src/repositories/simulationUnTreasuryReadRepository.js');

async function imfScenario(treasury = 10000) {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  // REQ-SW-719: MMF kredit samo clanicama UN, pa je i treca drzava clanica; nonMemberStateId je van UN.
  const outsiderStateId = await createState(scenario.simulationId, 'Treca clanica', 5);
  const nonMemberStateId = await createState(scenario.simulationId, 'Van UN', 6);
  for (const stateId of [scenario.attackerStateId, scenario.defenderStateId, outsiderStateId]) {
    await run('INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);', [
      scenario.simulationId,
      stateId
    ]);
  }
  const [organization] = await all('SELECT un_state_id FROM simulation_un_organizations WHERE simulation_id = ?;', [scenario.simulationId]);
  await run('UPDATE simulation_states SET starting_budget = ? WHERE id = ?;', [treasury, organization.un_state_id]);
  return { ...scenario, outsiderStateId, nonMemberStateId, unStateId: organization.un_state_id };
}

async function budgetOf(stateId) {
  const [row] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  return Number(row.starting_budget);
}

async function proposeLoan(scenario, toStateId, principalAmount = 2000) {
  await createUnImfLoanRecord(scenario.simulationId, {
    proposerStateId: scenario.attackerStateId, toStateId, principalAmount, interestPercent: 10, installmentCount: 4
  });
  const [loan] = await all('SELECT * FROM simulation_un_imf_loans WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [scenario.simulationId]);
  return loan;
}

async function proposeResolution(scenario, imfLoanIds) {
  await createUnResolutionRecord(scenario.simulationId, {
    title: 'Pomoc MMF', description: 'Test', proposerStateId: scenario.attackerStateId, imfLoanIds
  });
  const [row] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [scenario.simulationId]);
  return row.id;
}

test('predlog MMF kredita clanici bez krize ceka rezoluciju i ne isplacuje novac; drzava van UN ne moze', async () => {
  const scenario = await imfScenario();
  await assert.rejects(() => proposeLoan(scenario, scenario.nonMemberStateId), /članica UN/);
  const loan = await proposeLoan(scenario, scenario.outsiderStateId);

  assert.equal(loan.status, 'proposed');
  assert.equal(loan.resolution_id, null);
  assert.equal(await budgetOf(scenario.outsiderStateId), 1000000);
  assert.equal(await budgetOf(scenario.unStateId), 10000);
  const [read] = await readUnImfLoans(scenario.simulationId);
  assert.equal(read.proposerStateName !== null, true);
  assert.equal(read.resolutionNumber, null);
});

test('usvojena rezolucija isplacuje navedene predloge, a odbijena ih vraca na cekanje', async () => {
  const scenario = await imfScenario();
  const first = await proposeLoan(scenario, scenario.outsiderStateId, 2000);
  const second = await proposeLoan(scenario, scenario.defenderStateId, 1000);

  const rejectedId = await proposeResolution(scenario, [first.id]);
  await assert.rejects(() => proposeResolution(scenario, [first.id]), /već u rezoluciji/);
  await voteUnResolutionRecord(scenario.simulationId, rejectedId, { voterStateId: scenario.defenderStateId, vote: 'no' });
  await voteUnResolutionRecord(scenario.simulationId, rejectedId, { voterStateId: scenario.outsiderStateId, vote: 'no' });
  const [released] = await all('SELECT status, resolution_id FROM simulation_un_imf_loans WHERE id = ?;', [first.id]);
  assert.deepEqual([released.status, released.resolution_id], ['proposed', null]);

  const adoptedId = await proposeResolution(scenario, [first.id, second.id]);
  await voteUnResolutionRecord(scenario.simulationId, adoptedId, { voterStateId: scenario.defenderStateId, vote: 'yes' });
  const loans = await all('SELECT status, resolution_id, remaining_amount FROM simulation_un_imf_loans WHERE id IN (?, ?) ORDER BY id;', [first.id, second.id]);
  assert.deepEqual(loans.map((row) => [row.status, row.resolution_id]), [['active', adoptedId], ['active', adoptedId]]);
  assert.equal(loans[0].remaining_amount, 2200);
  assert.equal(await budgetOf(scenario.outsiderStateId), 1002000);
  assert.equal(await budgetOf(scenario.unStateId), 7000);
});

test('kredit bez pokrica u trezoru ostaje neisplacen, a predlagac moze povuci predlog', async () => {
  const scenario = await imfScenario(1500);
  const tooBig = await proposeLoan(scenario, scenario.outsiderStateId, 2000);
  const withdrawn = await proposeLoan(scenario, scenario.defenderStateId, 500);

  await assert.rejects(
    () => withdrawUnImfLoanRecord(scenario.simulationId, withdrawn.id, { proposerStateId: scenario.defenderStateId }),
    /samo država predlagač/
  );
  await withdrawUnImfLoanRecord(scenario.simulationId, withdrawn.id, { proposerStateId: scenario.attackerStateId });
  await assert.rejects(() => proposeResolution(scenario, [withdrawn.id]), /nije predlog na čekanju/);

  const resolutionId = await proposeResolution(scenario, [tooBig.id]);
  await voteUnResolutionRecord(scenario.simulationId, resolutionId, { voterStateId: scenario.defenderStateId, vote: 'yes' });
  const [row] = await all('SELECT status FROM simulation_un_imf_loans WHERE id = ?;', [tooBig.id]);
  assert.equal(row.status, 'unfunded');
  assert.equal(await budgetOf(scenario.unStateId), 1500);
  assert.equal(await budgetOf(scenario.outsiderStateId), 1000000);
});

test('migracija stare tabele cuva kredite i istoriju otplata', async () => {
  const scenario = await imfScenario();
  const resolutionId = await proposeResolution(scenario, [(await proposeLoan(scenario, scenario.outsiderStateId)).id]);
  await run('PRAGMA foreign_keys = OFF;');
  await run('DROP TABLE simulation_un_imf_loans;');
  await run(`
    CREATE TABLE simulation_un_imf_loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT, simulation_id INTEGER NOT NULL, resolution_id INTEGER NOT NULL, to_state_id INTEGER NOT NULL,
      principal_amount REAL NOT NULL, interest_percent REAL NOT NULL DEFAULT 0, installment_count INTEGER NOT NULL,
      installment_amount REAL NOT NULL, remaining_amount REAL NOT NULL, paid_installments INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')), approved_year INTEGER, approved_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (simulation_id, resolution_id)
    );
  `);
  await run('PRAGMA foreign_keys = ON;');
  const legacy = await run(
    "INSERT INTO simulation_un_imf_loans (simulation_id, resolution_id, to_state_id, principal_amount, installment_count, installment_amount, remaining_amount, paid_installments, approved_year, approved_month) VALUES (?, ?, ?, 1000, 2, 500, 500, 1, 1950, 4);",
    [scenario.simulationId, resolutionId, scenario.defenderStateId]
  );
  await run('INSERT INTO simulation_un_imf_loan_installments (simulation_id, loan_id, amount) VALUES (?, ?, 500);', [scenario.simulationId, legacy.lastID]);

  const { ensureUnImfLoanSchema } = await import('../../src/config/schemas/unImfLoanSchema.js');
  await ensureUnImfLoanSchema(run, all);

  const [loan] = await all('SELECT status, resolution_id, proposed_year FROM simulation_un_imf_loans WHERE id = ?;', [legacy.lastID]);
  const installments = await all('SELECT id FROM simulation_un_imf_loan_installments WHERE loan_id = ?;', [legacy.lastID]);
  assert.deepEqual([loan.status, loan.resolution_id, loan.proposed_year], ['active', resolutionId, 1950]);
  assert.equal(installments.length, 1);
});

test.after(removeTemporaryDatabase);
