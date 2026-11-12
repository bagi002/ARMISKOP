import { all, run } from '../../config/database.js';
import { detachContractOrders } from '../../repositories/simulationCompanyAssetRepository.js';
import { CONTRACT_CANCEL_FEES } from '../../companies/companyConstants.js';
import { clearReservations, listReservations, releaseReservations } from '../../repositories/simulationCompanyInventoryRepository.js';
import { insertEvent } from '../../repositories/simulationCompanyMarketRepository.js';
import {
  findContract,
  listContracts,
  setContractStatus,
  updateBatch,
  updateContractTerms,
  updateInstallment
} from '../../repositories/simulationProcurementContractRepository.js';
import { recordStateExpense } from '../../repositories/simulationStateExpenseRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { recordBuyerPayment } from './companyLearningService.js';
import { creditBuyerPayment, refundUndelivered, releasePendingFunds, retainOnBuyerDefault } from './contractFundsService.js';
import { loadTimeline } from './marketIntelService.js';
import { parseAnnexRequest } from './procurementValidation.js';
import { ensureMilitaryBudget } from '../armyBudget/armyBudgetGuard.js';

// Otkaz, ranija uplata i aneks ugovora (REQ-SW-164). Predato ostaje kupcu,
// uplaceno a nepredato firma vraca kupcu sa svog racuna (REQ-SW-190) umanjeno za naknadu za otkaz:
// 10% nepredate vrednosti kad otkaze kupac, 20% kad kupac ne plati; gotovi komadi se vracaju u slobodnu zalihu (REQ-SW-223).
const OPEN_BATCH = new Set(['pending', 'ready']);

async function loadOpenContract(simulationId, contractIdValue) {
  const contract = await findContract(simulationId, parsePositiveInteger(contractIdValue, 'ID ugovora'));
  if (!contract) throw notFoundError('Ugovor nije pronadjen.', 'contract_not_found');
  if (['completed', 'cancelled'].includes(contract.status)) throw conflictError('Ugovor je zavrsen ili otkazan.', 'contract_closed');
  return contract;
}

function resolveCancellationFee(openBatches, initiator) {
  const undelivered = openBatches.reduce((sum, batch) => sum + batch.value, 0);
  return undelivered * (initiator === 'buyer' ? CONTRACT_CANCEL_FEES.buyer : CONTRACT_CANCEL_FEES.default);
}

// Bez sopstvene transakcije: koristi ga i obracun poteza (kupac ne plati posle tolerancije).
async function cancelContractInternal(simulationId, contract, turn, initiator) {
  await releasePendingFunds(simulationId, [contract], turn);
  const openBatches = contract.batches.filter((batch) => OPEN_BATCH.has(batch.status));
  const [paid] = await all('SELECT escrow FROM simulation_procurement_contracts WHERE id = ?;', [contract.id]);
  await retainOnBuyerDefault(contract, { escrow: paid.escrow, incurredCost: resolveCancellationFee(openBatches, initiator) }, turn);
  const [{ escrow }] = await all('SELECT escrow FROM simulation_procurement_contracts WHERE id = ?;', [contract.id]);
  const refund = await refundUndelivered(simulationId, contract, Math.max(0, Number(escrow)), turn);

  for (const installment of contract.installments.filter((entry) => entry.status === 'due')) {
    await updateInstallment(installment.id, { status: 'cancelled' });
  }
  for (const batch of openBatches) {
    const reservations = await listReservations(batch.id);
    await releaseReservations(reservations);
    await clearReservations(batch.id);
    await updateBatch(batch.id, { status: 'cancelled' });
  }
  await detachContractOrders(openBatches.map((batch) => batch.id));
  await setContractStatus(contract.id, 'cancelled', null);
  await insertEvent({
    simulationId, companyId: contract.companyId, productId: contract.productId, stateId: contract.stateId, category: contract.category,
    eventType: 'cancel', quantity: openBatches.reduce((sum, batch) => sum + batch.quantity, 0), contractId: contract.id, turn
  });
  // Otkaz kupca kvari ocenu placanja samo ako je ugovor tada kasnio sa placanjem (REQ-SW-196).
  if (initiator !== 'buyer') {
    await recordBuyerPayment({ companyId: contract.companyId, buyer: { id: contract.stateId }, eventType: 'missed', turn });
  } else if (contract.unpaidSinceTurn !== null && contract.unpaidSinceTurn !== undefined) {
    await recordBuyerPayment({ companyId: contract.companyId, buyer: { id: contract.stateId }, eventType: 'buyer_cancel', turn });
  }
  return refund;
}

async function cancelContractRemainder(simulationIdValue, contractIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const contract = await loadOpenContract(simulationId, contractIdValue);
  const { turn } = await loadTimeline(simulationId);
  await withTransaction(() => cancelContractInternal(simulationId, contract, turn, 'buyer'));
  return findContract(simulationId, contract.id);
}

// Ranija uplata sledece dospele rate (ili svih) iz budzeta kupca.
async function prepayContract(simulationIdValue, contractIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const contract = await loadOpenContract(simulationId, contractIdValue);
  const due = contract.installments.filter((entry) => entry.status === 'due').sort((left, right) => left.dueTurn - right.dueTurn);
  const selected = payload?.all ? due : due.slice(0, 1);
  if (selected.length === 0) throw conflictError('Ugovor nema dospelih rata za uplatu.', 'nothing_to_pay');
  const amount = selected.reduce((sum, entry) => sum + entry.amount, 0);
  const { turn } = await loadTimeline(simulationId);
  const obligationOffset = selected.filter((entry) => entry.dueTurn <= turn + 1).reduce((sum, entry) => sum + entry.amount, 0);
  const budgetOptions = await ensureMilitaryBudget({
    stateId: contract.stateId, armyId: contract.armyId, category: STATE_EXPENSE.WEAPON_PROCUREMENT, amount, obligationOffset
  });

  await withTransaction(async () => {
    const result = await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ? AND starting_budget >= ?;', [amount, contract.stateId, amount]);
    if (Number(result.changes) !== 1) throw conflictError('Drzava nema dovoljno budzeta za raniju uplatu.', 'insufficient_budget');
    await recordStateExpense(contract.stateId, STATE_EXPENSE.WEAPON_PROCUREMENT, amount, budgetOptions);
    for (const installment of selected) {
      await updateInstallment(installment.id, { status: 'paid', paidTurn: turn });
      await creditBuyerPayment({ simulationId, contract, amount: installment.amount, turn, idempotencyKey: `installment:${installment.id}`, note: `ranija uplata rate ${installment.seq}` });
    }
    if (contract.status === 'paused_payment') await setContractStatus(contract.id, 'active', null);
  });
  await recordBuyerPayment({ companyId: contract.companyId, buyer: { id: contract.stateId }, eventType: 'paid', turn });
  return findContract(simulationId, contract.id);
}

// Aneks: preostale serije i rate kasnije za 1-4 poteza; cena i vec izvrsene isporuke se ne menjaju.
async function annexContract(simulationIdValue, contractIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const contract = await loadOpenContract(simulationId, contractIdValue);
  const { shiftTurns } = parseAnnexRequest(payload);
  const { turn } = await loadTimeline(simulationId);
  const openBatches = contract.batches.filter((batch) => OPEN_BATCH.has(batch.status) && batch.dueTurn > turn);
  if (openBatches.length === 0) throw conflictError('Nema preostalih serija koje se mogu pomeriti.', 'nothing_to_annex');

  await withTransaction(async () => {
    for (const batch of openBatches) {
      await updateBatch(batch.id, { dueTurn: batch.dueTurn + shiftTurns });
      await run("UPDATE simulation_company_orders SET due_turn = due_turn + ? WHERE contract_batch_id = ? AND status = 'open';", [shiftTurns, batch.id]);
    }
    for (const installment of contract.installments.filter((entry) => entry.status === 'due' && entry.dueTurn > turn)) {
      await updateInstallment(installment.id, { status: 'due', dueTurn: installment.dueTurn + shiftTurns });
    }
    const annexes = [...(contract.terms.annexes ?? []), { turn, shiftTurns, batches: openBatches.map((batch) => batch.seq) }];
    await updateContractTerms(contract.id, { ...contract.terms, annexes });
  });
  return findContract(simulationId, contract.id);
}

async function listSimulationContracts(simulationIdValue, query = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return listContracts(simulationId, {
    stateId: query.stateId ? parsePositiveInteger(query.stateId, 'Drzava') : null,
    companyId: query.companyId ? parsePositiveInteger(query.companyId, 'Kompanija') : null,
    armyId: query.armyId ? parsePositiveInteger(query.armyId, 'Vojska') : null
  });
}

async function getSimulationContract(simulationIdValue, contractIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const contract = await findContract(simulationId, parsePositiveInteger(contractIdValue, 'ID ugovora'));
  if (!contract) throw notFoundError('Ugovor nije pronadjen.', 'contract_not_found');
  return contract;
}

export { annexContract, cancelContractInternal, cancelContractRemainder, getSimulationContract, listSimulationContracts, prepayContract };
