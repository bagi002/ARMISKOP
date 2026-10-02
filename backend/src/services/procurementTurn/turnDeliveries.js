import { run } from '../../config/database.js';
import { findCompany, recordLedger } from '../../repositories/simulationCompanyRepository.js';
import { applyContractMoney, insertPayment, setContractAllocation, updateBatch } from '../../repositories/simulationProcurementContractRepository.js';
import { deliverContractBatch } from '../companies/contractDeliveryService.js';

// Predaja dospelih placenih serija i penali za kasnjenje firme (REQ-SW-164).
// Ugovor koji jos ceka raspored (REQ-SW-205) predaje u Rezervu, bez penala za odlaganje zbog kupca.
// Penal se placa iz postojeceg novca firme; neplaceni deo ostaje potrazivanje i naplacuje se kasnije (REQ-SW-185).
async function payLatePenalty(context, contract, batch, lateTurns) {
  const { policy, timeline, simulationId } = context;
  const target = Math.min(policy.penaltyCap, policy.penaltyRate * lateTurns) * batch.value;
  const company = await findCompany(simulationId, contract.companyId);
  const amount = Math.min(Math.max(0, target - batch.penaltyPaid), Math.max(0, Number(company?.cash ?? 0)));
  await updateBatch(batch.id, { lateTurns, penaltyPaid: batch.penaltyPaid + amount });
  if (amount <= 0.005) return;

  await recordLedger({ simulationId, companyId: contract.companyId, turn: timeline.turn, entryType: 'penalty', amount: -amount, referenceType: 'contract', referenceId: contract.id, note: `Kasnjenje serije ${batch.seq} (${lateTurns} poteza)` });
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [amount, contract.stateId]);
  await applyContractMoney(contract.id, { penalties: amount });
  await insertPayment({ contractId: contract.id, kind: 'penalty', amount, turn: timeline.turn, idempotencyKey: `penalty:${batch.id}:${lateTurns}:${timeline.turn}`, note: 'Penal kasnjenja' });
}

async function processDeliveries(context) {
  const { timeline, simulationId } = context;
  const productsById = new Map(context.productViews.map((product) => [product.id, product]));

  for (const contract of [...context.contracts].sort((left, right) => left.id - right.id)) {
    if (!['active', 'paused_delivery'].includes(contract.status)) continue;
    const product = productsById.get(contract.productId);

    for (const batch of contract.batches.filter((entry) => ['pending', 'ready'].includes(entry.status) && entry.dueTurn <= timeline.turn)) {
      const result = batch.readyQuantity >= batch.quantity
        ? await deliverContractBatch({ simulationId, contract, batch, product, timeline })
        : { delivered: false, reason: 'not_ready' };

      if (result.reason === 'not_ready') {
        await payLatePenalty(context, contract, batch, timeline.turn - batch.dueTurn + 1);
      } else if (result.delivered && batch.dueTurn < timeline.turn && !contract.allocationPending) {
        await payLatePenalty(context, contract, batch, timeline.turn - batch.dueTurn);
      }
      if (result.delivered && contract.allocationPending) {
        await setContractAllocation(contract.id);
        contract.allocationPending = false;
      }
    }
  }
}

export { processDeliveries };
