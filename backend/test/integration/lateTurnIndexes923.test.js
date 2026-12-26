import assert from 'node:assert/strict';
import test from 'node:test';
import { all, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';
import { ensureChronicleSchema } from '../../src/config/schemas/chronicleSchema.js';
import { ensureCompanyAgentSchema } from '../../src/config/schemas/companyAgentSchema.js';
import { ensureCompanyCoreSchema } from '../../src/config/schemas/companySchema.js';
import { ensureProcurementSchema } from '../../src/config/schemas/procurementSchema.js';

// REQ-SW-1416 (#923): tabele koje rastu iz poteza u potez imaju indekse za česta čitanja u kasnoj partiji.
const INDEXED_QUERIES = [
  ['param_changes', 'SELECT * FROM simulation_company_parameter_changes WHERE company_id = 1 ORDER BY id DESC LIMIT 20'],
  ['decisions_sim_turn', 'SELECT * FROM simulation_company_decisions WHERE simulation_id = 1 AND turn = 10'],
  ['ledger_sim_turn', 'SELECT turn, company_id, entry_type, SUM(amount) FROM simulation_company_ledger WHERE simulation_id = 1 GROUP BY turn, company_id, entry_type'],
  ['factory_investments', 'SELECT * FROM simulation_factory_investments WHERE factory_id = 1 ORDER BY turn_number DESC LIMIT 10'],
  ['deliveries_contract', 'SELECT * FROM simulation_procurement_deliveries WHERE contract_id = 1 AND turn = 10'],
  ['payments_contract', 'SELECT * FROM simulation_procurement_payments WHERE contract_id = 1 AND turn = 10'],
  ['installments_due', "SELECT * FROM simulation_procurement_installments WHERE status = 'due' AND due_turn <= 10"],
  ['batches_due', "SELECT * FROM simulation_procurement_batches WHERE status = 'pending' AND due_turn <= 10"],
  ['reservations_batch', 'SELECT * FROM simulation_procurement_reservations WHERE batch_id = 1'],
  ['experiments_company', 'SELECT * FROM simulation_company_experiments WHERE company_id = 1 ORDER BY id DESC LIMIT 20'],
  ['announcements_sim', "SELECT * FROM simulation_company_announcements WHERE simulation_id = 1 AND status = 'announced'"]
];

test('svih 11 upita kasne partije koristi indeks umjesto punog skeniranja tabele', async (t) => {
  t.after(removeTemporaryDatabase);
  await ensureCompanyCoreSchema(run, all);
  await ensureCompanyAgentSchema(run);
  await ensureProcurementSchema(run, all);
  await ensureChronicleSchema(run);

  for (const [label, sql] of INDEXED_QUERIES) {
    const plan = await all(`EXPLAIN QUERY PLAN ${sql}`);
    const detail = plan.map((row) => row.detail).join(' | ');
    assert.match(detail, /USING (?:COVERING )?INDEX idx_/, `${label}: očekivan indeks, dobijeno: ${detail}`);
    assert.doesNotMatch(detail, /^SCAN /, `${label}: ne smije biti puni SCAN: ${detail}`);
  }
});
