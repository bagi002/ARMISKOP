// Sazetak ugovora jedne vojske za panel "Nabavke vojske" (REQ-SW-180).
const OPEN_CONTRACT_STATUSES = new Set(['active', 'paused_payment', 'paused_delivery']);
const CALENDAR_TURNS = 8;

function isOpenContract(contract) {
  return OPEN_CONTRACT_STATUSES.has(contract.status);
}

function openBatchesOf(contract) {
  return contract.batches.filter((batch) => ['pending', 'ready'].includes(batch.status));
}

function dueInstallmentsOf(contract) {
  return contract.installments.filter((installment) => installment.status === 'due');
}

function summarizeContract(contract, currentTurn) {
  const openBatches = openBatchesOf(contract);
  const due = dueInstallmentsOf(contract);
  return {
    remainingUnits: openBatches.reduce((sum, batch) => sum + batch.quantity, 0),
    nextBatch: openBatches[0] ?? null,
    nextInstallment: due[0] ?? null,
    overdue: due.filter((installment) => installment.dueTurn < currentTurn).reduce((sum, installment) => sum + installment.amount, 0)
  };
}

function summarizeArmyContracts(contracts, currentTurn) {
  const open = contracts.filter(isOpenContract);
  const summaries = open.map((contract) => summarizeContract(contract, currentTurn));
  return {
    openCount: open.length,
    closedCount: contracts.length - open.length,
    remainingUnits: summaries.reduce((sum, entry) => sum + entry.remainingUnits, 0),
    remainingPayments: open.flatMap(dueInstallmentsOf).reduce((sum, installment) => sum + installment.amount, 0),
    overdue: summaries.reduce((sum, entry) => sum + entry.overdue, 0)
  };
}

// Rate po potezima: dospelo iz proslosti se sabira u tekuci potez.
function buildArmyObligations(contracts, currentTurn) {
  const turns = Array.from({ length: CALENDAR_TURNS }, (_, index) => ({ turn: currentTurn + index, amount: 0 }));
  contracts.filter(isOpenContract).flatMap(dueInstallmentsOf).forEach((installment) => {
    const index = Math.max(0, installment.dueTurn - currentTurn);
    if (index < CALENDAR_TURNS) turns[index].amount += installment.amount;
  });
  return turns;
}

export { buildArmyObligations, isOpenContract, summarizeArmyContracts, summarizeContract };
