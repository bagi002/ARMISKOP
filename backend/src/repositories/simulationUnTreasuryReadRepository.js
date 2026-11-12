import { all } from '../config/database.js';

async function readUnBudgetTransfers(simulationId) {
  const budgetTransferRows = await all(
    `
      SELECT
        transfer.id,
        transfer.from_state_id,
        from_state.name AS from_state_name,
        from_state.is_confederation AS from_state_is_confederation,
        transfer.amount,
        transfer.transfer_type,
        transfer.transfer_year,
        transfer.transfer_month
      FROM simulation_un_budget_transfers transfer
      INNER JOIN simulation_states from_state
        ON from_state.id = transfer.from_state_id
      WHERE transfer.simulation_id = ?
      ORDER BY transfer.transfer_year DESC, transfer.transfer_month DESC, transfer.id DESC
      LIMIT 30;
    `,
    [simulationId]
  );

  return budgetTransferRows.map((row) => ({
    id: Number(row.id),
    fromStateId: Number(row.from_state_id),
    fromStateName: row.from_state_name,
    fromStateIsConfederation: Number(row.from_state_is_confederation ?? 0) === 1,
    amount: Number(row.amount),
    transferType: row.transfer_type,
    transferYear: row.transfer_year === null ? null : Number(row.transfer_year),
    transferMonth: row.transfer_month === null ? null : Number(row.transfer_month)
  }));
}

const IMF_STATUS_ORDER = "CASE loan.status WHEN 'proposed' THEN 0 WHEN 'active' THEN 1 ELSE 2 END";

function toNullableNumber(value) {
  return value === null || value === undefined ? null : Number(value);
}

// Predlozi (bez rezolucije ili u rezoluciji na glasanju), aktivni i zatvoreni krediti (REQ-SW-257).
async function readUnImfLoans(simulationId) {
  const imfLoanRows = await all(
    `
      SELECT
        loan.*,
        res.resolution_number,
        res.title AS resolution_title,
        res.status AS resolution_status,
        target_state.name AS to_state_name,
        target_state.is_confederation AS to_state_is_confederation,
        proposer.name AS proposer_state_name
      FROM simulation_un_imf_loans loan
      INNER JOIN simulation_states target_state ON target_state.id = loan.to_state_id
      LEFT JOIN simulation_states proposer ON proposer.id = loan.proposer_state_id
      LEFT JOIN simulation_un_resolutions res ON res.id = loan.resolution_id
      WHERE loan.simulation_id = ?
      ORDER BY ${IMF_STATUS_ORDER} ASC, loan.id DESC;
    `,
    [simulationId]
  );

  return imfLoanRows.map((row) => ({
    id: Number(row.id),
    resolutionId: toNullableNumber(row.resolution_id),
    resolutionNumber: toNullableNumber(row.resolution_number),
    resolutionTitle: row.resolution_title ?? null,
    resolutionStatus: row.resolution_status ?? null,
    toStateId: Number(row.to_state_id),
    toStateName: row.to_state_name,
    toStateIsConfederation: Number(row.to_state_is_confederation ?? 0) === 1,
    proposerStateId: toNullableNumber(row.proposer_state_id),
    proposerStateName: row.proposer_state_name ?? null,
    principalAmount: Number(row.principal_amount),
    interestPercent: Number(row.interest_percent),
    installmentCount: Number(row.installment_count),
    installmentAmount: Number(row.installment_amount),
    remainingAmount: Number(row.remaining_amount),
    paidInstallments: Number(row.paid_installments),
    status: row.status,
    proposedYear: toNullableNumber(row.proposed_year),
    proposedMonth: toNullableNumber(row.proposed_month),
    approvedYear: toNullableNumber(row.approved_year),
    approvedMonth: toNullableNumber(row.approved_month)
  }));
}

async function readUnImfInstallments(simulationId) {
  const imfInstallmentRows = await all(
    `
      SELECT
        installment.id,
        installment.loan_id,
        installment.amount,
        installment.payment_year,
        installment.payment_month,
        loan.to_state_id,
        target_state.name AS to_state_name,
        target_state.is_confederation AS to_state_is_confederation
      FROM simulation_un_imf_loan_installments installment
      INNER JOIN simulation_un_imf_loans loan
        ON loan.id = installment.loan_id
      INNER JOIN simulation_states target_state
        ON target_state.id = loan.to_state_id
      WHERE installment.simulation_id = ?
      ORDER BY installment.payment_year DESC, installment.payment_month DESC, installment.id DESC
      LIMIT 30;
    `,
    [simulationId]
  );

  return imfInstallmentRows.map((row) => ({
    id: Number(row.id),
    loanId: Number(row.loan_id),
    toStateId: Number(row.to_state_id),
    toStateName: row.to_state_name,
    toStateIsConfederation: Number(row.to_state_is_confederation ?? 0) === 1,
    amount: Number(row.amount),
    paymentYear: row.payment_year === null ? null : Number(row.payment_year),
    paymentMonth: row.payment_month === null ? null : Number(row.payment_month)
  }));
}

export { readUnBudgetTransfers, readUnImfInstallments, readUnImfLoans };
