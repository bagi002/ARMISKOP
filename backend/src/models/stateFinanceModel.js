// Prikaz kredita i obaveza drzave za karticu "Ekonomija" (REQ-SW-264).
function presentInstallmentPlan(row, principalAmount) {
  const status = row.status;
  const installmentCount = Number(row.installment_count ?? 0);
  const paidInstallments = Number(row.paid_installments ?? 0);
  const installmentAmount = Number(row.installment_amount ?? 0);
  const remainingAmount = Number(row.remaining_amount ?? 0);
  const isOpen = status === 'active' || status === 'proposed';
  return {
    id: Number(row.id),
    status,
    principalAmount,
    interestPercent: Number(row.interest_percent ?? 0),
    installmentCount,
    paidInstallments,
    remainingInstallments: isOpen ? Math.max(0, installmentCount - paidInstallments) : 0,
    installmentAmount,
    totalRepayment: installmentAmount * installmentCount,
    remainingAmount: isOpen ? remainingAmount : 0,
    nextInstallment: status === 'active' ? Math.min(remainingAmount, installmentAmount) : 0
  };
}

function presentImfLoan(row) {
  return {
    ...presentInstallmentPlan(row, Number(row.principal_amount ?? 0)),
    kind: 'imf',
    lenderName: 'MMF (UN)',
    resolutionNumber: row.resolution_number === null || row.resolution_number === undefined ? null : Number(row.resolution_number)
  };
}

// Kredit izmedju drzava: "taken" kada drzava duguje (primalac), "given" kada joj se vraca (davalac).
function presentStateCredit(row, stateId) {
  const isDebtor = Number(row.to_state_id) === Number(stateId);
  return {
    ...presentInstallmentPlan(row, Number(row.principal_amount ?? 0)),
    kind: 'state_credit',
    direction: isDebtor ? 'taken' : 'given',
    counterpartName: isDebtor ? row.from_state_name : row.to_state_name
  };
}

function presentReparation(row, stateId) {
  const isDebtor = Number(row.debtor_state_id) === Number(stateId);
  return {
    ...presentInstallmentPlan(row, Number(row.total_amount ?? 0)),
    kind: 'reparation',
    direction: isDebtor ? 'taken' : 'given',
    debtorStateId: Number(row.debtor_state_id),
    counterpartName: isDebtor ? row.creditor_name_snapshot : row.debtor_name_snapshot
  };
}

// Zbir otvorenog duga i rate po potezu za obaveze koje drzava placa.
function summarizeDebts(debts) {
  const active = debts.filter((debt) => debt.status === 'active');
  return {
    activeCount: active.length,
    remainingAmount: active.reduce((sum, debt) => sum + debt.remainingAmount, 0),
    installmentPerTurn: active.reduce((sum, debt) => sum + debt.nextInstallment, 0)
  };
}

export { presentImfLoan, presentReparation, presentStateCredit, summarizeDebts };
