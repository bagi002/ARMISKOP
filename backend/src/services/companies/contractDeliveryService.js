import { all } from '../../config/database.js';
import {
  clearReservations,
  consumeReservations,
  findLotsByIds,
  listReservations,
  resolveLotStats
} from '../../repositories/simulationCompanyInventoryRepository.js';
import { insertEvent } from '../../repositories/simulationCompanyMarketRepository.js';
import { applyContractMoney, loadContractMoney, setContractStatus, updateBatch } from '../../repositories/simulationProcurementContractRepository.js';
import { deliverToArmy, insertDeliveryRecord, splitManualDistribution } from '../../repositories/simulationProcurementDeliveryRepository.js';
import { recordContractFulfilled } from '../../repositories/diplomacy/diplomacyEventHooks.js';

// Predaja placene serije vojsci tacno jednom (REQ-SW-164): rezervacija se trosi, a novac je firma
// vec dobila pri uplati kupca (REQ-SW-190).

async function completeContractIfDone(contractId) {
  const [row] = await all(
    "SELECT COUNT(*) AS open_batches FROM simulation_procurement_batches WHERE contract_id = ? AND status IN ('pending', 'ready');",
    [contractId]
  );
  if (Number(row?.open_batches ?? 0) === 0) {
    await setContractStatus(contractId, 'completed', null);
    await recordContractFulfilled(contractId);
  }
}

// Vraca { delivered: boolean, reason? }; ne predaje nepotpuno pripremljenu ili neplacenu seriju.
async function deliverContractBatch({ simulationId, contract, batch, product, timeline }) {
  const value = batch.quantity * batch.unitPrice;
  const money = await loadContractMoney(contract.id);

  if (money.escrow + 0.01 < value) return { delivered: false, reason: 'unpaid' };

  const reservations = await listReservations(batch.id);
  const reservedQuantity = reservations.reduce((sum, reservation) => sum + reservation.quantity, 0);
  if (reservedQuantity < batch.quantity) return { delivered: false, reason: 'not_ready' };

  const lots = new Map((await findLotsByIds(reservations.map((reservation) => reservation.inventoryId))).map((lot) => [lot.id, lot]));
  const parts = reservations.map((reservation) => {
    const lot = lots.get(reservation.inventoryId);
    return { quantity: reservation.quantity, stats: resolveLotStats(product, lot, timeline.date), producedDate: { year: lot.producedYear, month: lot.producedMonth } };
  });
  const manual = contract.holdingDistribution;
  const batches = [...contract.batches].sort((a, b) => a.seq - b.seq);
  const batchIndex = batches.findIndex((entry) => entry.id === batch.id);
  const validManual = Array.isArray(manual) && manual.reduce((sum, item) => sum + Number(item.quantity || 0), 0) === contract.quantity;
  const targetContract = validManual && batchIndex >= 0
    ? { ...contract, holdingDistribution: splitManualDistribution(manual, batches)[batchIndex] } : contract;
  const result = await deliverToArmy(simulationId, targetContract, product, parts, { useManualDistribution: validManual });

  if (!result.delivered) {
    await setContractStatus(contract.id, 'paused_delivery');
    return { delivered: false, reason: result.reason };
  }

  await consumeReservations(reservations);
  await clearReservations(batch.id);
  await applyContractMoney(contract.id, { escrow: -value, delivered: value });
  await updateBatch(batch.id, { status: 'delivered', deliveredTurn: timeline.turn });
  const cost = reservations.reduce((sum, reservation) => sum + reservation.quantity * Number(lots.get(reservation.inventoryId)?.unitCost ?? 0), 0);
  await insertDeliveryRecord({ contractId: contract.id, batchId: batch.id, quantity: batch.quantity, value, cost, turn: timeline.turn, armyId: result.target.armyId, groupId: result.target.groupId });
  await insertEvent({
    simulationId, companyId: contract.companyId, productId: product.id, stateId: contract.stateId, category: product.category,
    eventType: 'delivery', quantity: batch.quantity, unitPrice: batch.unitPrice, value, contractId: contract.id, turn: timeline.turn
  });
  if (money.status === 'paused_delivery') await setContractStatus(contract.id, 'active');
  await completeContractIfDone(contract.id);
  return { delivered: true, fallbackTarget: result.target.fallback };
}

export { deliverContractBatch };
