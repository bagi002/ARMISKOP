function normalizeStateBudgetTransferRow(row) {
  const principalAmount = Number(row.principal_amount ?? 0);
  const interestPercent = Number(row.interest_percent ?? 0);
  const installmentCount = Number(row.installment_count ?? 0);
  const installmentAmount = Number(row.installment_amount ?? 0);
  const remainingAmount = Number(row.remaining_amount ?? 0);
  const paidInstallments = Number(row.paid_installments ?? 0);

  return {
    id: row.id,
    simulationId: Number(row.simulation_id),
    fromStateId: Number(row.from_state_id),
    fromStateName: row.from_state_name,
    toStateId: Number(row.to_state_id),
    toStateName: row.to_state_name,
    mode: row.transfer_mode,
    principalAmount,
    interestPercent,
    installmentCount,
    installmentAmount,
    remainingAmount,
    paidInstallments,
    totalRepaymentAmount: row.transfer_mode === 'credit' ? principalAmount * (1 + interestPercent / 100) : principalAmount,
    status: row.status,
    createdAt: row.created_at
  };
}

export { normalizeStateBudgetTransferRow };
