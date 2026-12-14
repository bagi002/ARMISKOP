import { run } from '../../config/database.js';
import { PAYMENT_TOLERANCE_TURNS } from '../../companies/companyConstants.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { setContractStatus, updateInstallment } from '../../repositories/simulationProcurementContractRepository.js';
import { recordStateExpense } from '../../repositories/simulationStateExpenseRepository.js';
import { recordBuyerPayment } from '../companies/companyLearningService.js';
import { creditBuyerPayment } from '../companies/contractFundsService.js';
import { cancelContractInternal } from '../companies/contractService.js';
import { hasBudgetFor } from '../../repositories/simulationStateBudgetPotRepository.js';

// Dospele rate (REQ-SW-164): automatska naplata ako ima budzeta, inace pauza; posle tolerancije otkaz ostatka.
// Placena rata odmah je na racunu firme (REQ-SW-190).
function sortDueInstallments(contracts, turn) {
  return contracts
    .flatMap((contract) => contract.installments
      .filter((installment) => installment.status === 'due' && installment.dueTurn <= turn)
      .map((installment) => ({ installment, contract })))
    .sort((left, right) => left.installment.dueTurn - right.installment.dueTurn
      || left.contract.signedTurn - right.contract.signedTurn
      || left.contract.id - right.contract.id
      || left.installment.seq - right.installment.seq);
}

async function payInstallment(simulationId, contract, installment, turn) {
  // Rata se placa iz budzeta vojske ugovora (REQ-SW-383), bez rezerve za obaveze.
  const budgetOptions = { armyId: contract.armyId ?? null };
  if (!(await hasBudgetFor(contract.stateId, STATE_EXPENSE.WEAPON_PROCUREMENT, installment.amount, budgetOptions))) return false;
  const result = await run(
    'UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ? AND starting_budget >= ?;',
    [installment.amount, contract.stateId, installment.amount]
  );
  if (Number(result.changes) !== 1) return false;

  await recordStateExpense(contract.stateId, STATE_EXPENSE.WEAPON_PROCUREMENT, installment.amount, budgetOptions);
  await updateInstallment(installment.id, { status: 'paid', paidTurn: turn });
  await creditBuyerPayment({ simulationId, contract, amount: installment.amount, turn, idempotencyKey: `installment:${installment.id}`, note: `rata ${installment.seq}` });
  return true;
}

async function processInstallments(simulationId, contracts, turn) {
  const blocked = new Set();

  for (const { installment, contract } of sortDueInstallments(contracts, turn)) {
    if (blocked.has(contract.id)) continue;

    if (await payInstallment(simulationId, contract, installment, turn)) {
      await recordBuyerPayment({ companyId: contract.companyId, buyer: { id: contract.stateId }, eventType: installment.dueTurn === turn ? 'paid' : 'late', turn });
      continue;
    }

    blocked.add(contract.id);
    if (contract.unpaidSinceTurn === null) {
      await setContractStatus(contract.id, 'paused_payment', turn);
      await recordBuyerPayment({ companyId: contract.companyId, buyer: { id: contract.stateId }, eventType: 'late', turn });
    }
  }

  for (const contract of contracts) {
    if (blocked.has(contract.id)) {
      const since = contract.unpaidSinceTurn ?? turn;
      if (turn - since >= PAYMENT_TOLERANCE_TURNS) {
        await cancelContractInternal(simulationId, contract, turn, 'company');
      }
      continue;
    }
    if (contract.status === 'paused_payment') {
      await setContractStatus(contract.id, 'active', null);
    }
  }
}

export { payInstallment, processInstallments };
