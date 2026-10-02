import { all, run } from '../config/database.js';

// Novac ugovora (REQ-SW-164, REQ-SW-190, REQ-SW-191): promene su inkrementalne da ne prepisu istovremene izmene.
// escrow = uplaceno a jos nepredato (evidencija); sam novac je vec na racunu firme.
async function applyContractMoney(contractId, { escrow = 0, paid = 0, refunded = 0, delivered = 0, penalties = 0, retained = 0 }) {
  await run(
    `UPDATE simulation_procurement_contracts SET escrow = escrow + ?, paid_total = paid_total + ?, refunded_total = refunded_total + ?,
       delivered_value = delivered_value + ?, penalties_total = penalties_total + ?, retained_total = retained_total + ?,
       version = version + 1 WHERE id = ?;`,
    [escrow, paid, refunded, delivered, penalties, retained, contractId]
  );
}

async function loadContractMoney(contractId) {
  const [row] = await all('SELECT escrow, funds_pending, status FROM simulation_procurement_contracts WHERE id = ?;', [contractId]);
  return { escrow: Number(row?.escrow ?? 0), fundsPending: Number(row?.funds_pending ?? 0), status: row?.status };
}

async function clearFundsPending(contractId) {
  await run('UPDATE simulation_procurement_contracts SET funds_pending = 0, version = version + 1 WHERE id = ?;', [contractId]);
}

export { applyContractMoney, clearFundsPending, loadContractMoney };
