import { all, run } from '../../config/database.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { findCompany, recordLedger, updateCompany } from '../../repositories/simulationCompanyRepository.js';
import { applyContractMoney, clearFundsPending, insertPayment } from '../../repositories/simulationProcurementContractRepository.js';
import { STATE_INCOME } from '../../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from '../../repositories/simulationStateIncomeLedgerRepository.js';

// Uplate kupca (REQ-SW-190): avans, rata ili ranija uplata odmah su na racunu firme i firma ih slobodno koristi.
async function creditBuyerPayment({ simulationId, contract, amount, turn, idempotencyKey, note }) {
  if (amount <= 0.005) return;
  await applyContractMoney(contract.id, { escrow: amount, paid: amount });
  await insertPayment({ contractId: contract.id, kind: 'payment', amount, turn, idempotencyKey, note });
  await recordLedger({ simulationId, companyId: contract.companyId, turn, entryType: 'buyer_payment', amount, referenceType: 'contract', referenceId: contract.id, note: `Uplata kupca: ${note}` });
}

// Stari ugovori: uplate koje su do sada cekale predaju prelaze firmi jednom.
async function releasePendingFunds(simulationId, contracts, turn) {
  for (const contract of contracts.filter((entry) => entry.fundsPending > 0.005)) {
    await clearFundsPending(contract.id);
    await recordLedger({ simulationId, companyId: contract.companyId, turn, entryType: 'buyer_payment', amount: contract.fundsPending, referenceType: 'contract', referenceId: contract.id, note: 'Ranije uplate kupca prenete firmi' });
  }
}

// Pri pokretanju: zaglavljene uplate starih ugovora odmah prelaze firmama, u tekucem potezu svake simulacije.
async function releaseStuckContractFunds() {
  const rows = await all(
    `SELECT k.id, k.company_id, k.simulation_id, k.funds_pending, s.turn_number FROM simulation_procurement_contracts k
     INNER JOIN simulations s ON s.id = k.simulation_id WHERE k.funds_pending > 0.005;`
  );
  if (rows.length === 0) return 0;
  await withTransaction(async () => {
    for (const row of rows) {
      const contract = { id: Number(row.id), companyId: Number(row.company_id), fundsPending: Number(row.funds_pending) };
      await releasePendingFunds(Number(row.simulation_id), [contract], Number(row.turn_number ?? 0));
    }
  });
  return rows.length;
}

// Otkaz: firma vraca kupcu uplaceno a nepredato; ako nema dovoljno novca, manjak pozajmljuje od banke.
async function refundUndelivered(simulationId, contract, amount, turn) {
  const refund = Math.max(0, Number(amount || 0));
  if (refund <= 0.005) return 0;
  const company = await findCompany(simulationId, contract.companyId);
  const shortfall = refund - Math.min(refund, Math.max(0, Number(company?.cash ?? 0)));
  if (shortfall > 0.005) {
    await recordLedger({ simulationId, companyId: contract.companyId, turn, entryType: 'credit_draw', amount: shortfall, referenceType: 'contract', referenceId: contract.id, note: 'Kredit za povrat kupcu' });
    await updateCompany(contract.companyId, { creditDrawn: Number(company.creditDrawn) + shortfall });
  }
  await applyContractMoney(contract.id, { escrow: -refund, refunded: refund });
  await recordLedger({ simulationId, companyId: contract.companyId, turn, entryType: 'refund', amount: -refund, referenceType: 'contract', referenceId: contract.id, note: 'Povrat kupcu pri otkazu' });
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [refund, contract.stateId]);
  await recordStateIncome(contract.stateId, STATE_INCOME.PROCUREMENT_REFUND, refund);
  await insertPayment({ contractId: contract.id, kind: 'refund', amount: refund, turn, idempotencyKey: `cancel:${contract.id}`, note: 'Povrat pri otkazu' });
  return refund;
}

// Otkaz: firma zadrzava placeno a nepredato do iznosa naknade za otkaz (REQ-SW-191, REQ-SW-223).
async function retainOnBuyerDefault(contract, { escrow, incurredCost }, turn) {
  const retained = Math.min(Math.max(0, Number(escrow || 0)), Math.max(0, Number(incurredCost || 0)));
  if (retained <= 0.005) return 0;
  await applyContractMoney(contract.id, { escrow: -retained, retained });
  await insertPayment({ contractId: contract.id, kind: 'retained', amount: retained, turn, idempotencyKey: `retained:${contract.id}`, note: 'Naknada za otkaz ugovora' });
  return retained;
}

export { creditBuyerPayment, refundUndelivered, releasePendingFunds, releaseStuckContractFunds, retainOnBuyerDefault };
