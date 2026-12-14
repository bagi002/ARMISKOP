import { all } from '../../config/database.js';
import { selectUrgentBatches } from '../../companies/warSupplyPolicy.js';
import { updateBatch } from '../../repositories/simulationProcurementContractRepository.js';
import { hasBudgetFor } from '../../repositories/simulationStateBudgetPotRepository.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { payInstallment } from './turnPayments.js';

// Hitno naoruzavanje drzave u ratu bez pusaka (REQ-SW-774).
async function loadRiflesOfWarStates(simulationId) {
  const rows = await all(
    `SELECT DISTINCT p.state_id,
            (SELECT COALESCE(SUM(k.quantity), 0) FROM simulation_army_weapon_stacks k
             INNER JOIN simulation_armies a ON a.id = k.army_id
             WHERE a.state_id = p.state_id AND k.category = 'small_arms') AS rifles
     FROM simulation_war_participants p INNER JOIN simulation_wars w ON w.id = p.war_id
     WHERE p.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IS NOT NULL;`,
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.rifles)]));
}

// Skup serija pusaka koje idu ispred ostalih ugovora.
async function loadUrgentBatchIds(context) {
  const categoryByProduct = new Map(context.productViews.map((product) => [product.id, product.category]));
  const contracts = context.contracts.filter((contract) => contract.status === 'active' && categoryByProduct.get(contract.productId) === 'small_arms');
  return selectUrgentBatches(contracts, await loadRiflesOfWarStates(context.simulationId));
}

// Gotova hitna serija se placa i predaje odmah, ne tek u ugovorenom roku; bez novca ostaje ugovoreni rok.
async function expediteUrgentBatches(context, urgentBatchIds) {
  const { simulationId, timeline: { turn } } = context;
  for (const contract of context.contracts) {
    for (const batch of contract.batches) {
      if (!urgentBatchIds.has(batch.id) || batch.dueTurn <= turn || batch.readyQuantity < batch.quantity) continue;
      const unpaid = contract.installments.filter((entry) => entry.status === 'due' && entry.dueTurn <= batch.dueTurn);
      const amount = unpaid.reduce((sum, entry) => sum + entry.amount, 0);
      if (amount > 0 && !(await hasBudgetFor(contract.stateId, STATE_EXPENSE.WEAPON_PROCUREMENT, amount, { armyId: contract.armyId ?? null }))) continue;
      let paid = true;
      for (const installment of unpaid) {
        paid = paid && await payInstallment(simulationId, contract, installment, turn);
        if (paid) installment.status = 'paid';
      }
      if (paid) await updateBatch(batch.id, { dueTurn: turn });
    }
  }
}

export { expediteUrgentBatches, loadUrgentBatchIds };
