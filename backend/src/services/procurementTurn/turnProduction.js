import { resolveProductionFunding } from '../../companies/companyFinancePolicy.js';
import { executeProductionTurn } from '../../companies/productionSchedulePolicy.js';
import { resolveSetupCost } from '../../companies/productCostPolicy.js';
import { applyTechGain, resolveProductionGain } from '../../companies/technologyPolicy.js';
import { recordLedger, updateCompany } from '../../repositories/simulationCompanyRepository.js';
import { updateLine, updateOrderProgress } from '../../repositories/simulationCompanyAssetRepository.js';
import { insertLot, saveReservations } from '../../repositories/simulationCompanyInventoryRepository.js';
import { updateProduct, upsertCompetency } from '../../repositories/simulationCompanyProductRepository.js';
import { addBatchReadyQuantity } from '../../repositories/simulationProcurementContractRepository.js';

// Proizvodnja poteza (REQ-SW-165, REQ-SW-185): ugovori pre zalihe, fiksni troskovi pre rada, bez zalihe u krizi.
function resolveAvailableLines(lines, turn) {
  return lines.flatMap((line) => {
    if (line.state === 'sold' || line.state === 'mothballed') return [];
    if (line.state === 'building') {
      if (line.readyTurn === null || line.readyTurn > turn) return [];
      return [{ ...line, availablePoints: line.capacityPoints * (line.readyTurn === turn ? 0.5 : 1) }];
    }
    return [{ ...line, availablePoints: line.capacityPoints }];
  });
}

// Probni obracun sa neogranicenim novcem: koliko ugovornog rada linije stvarno mogu uraditi ovog poteza (REQ-SW-185).
function resolveContractWorkNow(lines, orders, productsById) {
  const contractOrders = orders.filter((order) => order.contractBatchId);
  if (contractOrders.length === 0) return 0;
  const trial = executeProductionTurn({ lines, orders: contractOrders, productsById, budget: { contract: Number.MAX_SAFE_INTEGER, stock: 0 } });
  return trial.orders.reduce((sum, order) => sum + order.costNow, 0);
}

async function fundProduction(context, company, lines, orders, productsById) {
  const room = context.policy.creditEnabled ? Math.max(0, company.finance.creditLimit - company.creditDrawn) : 0;
  const funding = resolveProductionFunding({
    cash: company.cash, creditRoom: room, contractWorkNow: resolveContractWorkNow(lines, orders, productsById),
    contractReserve: company.finance.contractReserve, operatingReserve: company.finance.operatingReserve,
    dueDebt: company.dueDebt, allowStock: company.status !== 'crisis'
  });
  if (funding.draw > 0) {
    await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'credit_draw', amount: funding.draw, note: 'Kredit za rad na ugovorima' });
    await updateCompany(company.id, { creditDrawn: company.creditDrawn + funding.draw });
  }
  return { contract: funding.contract, stock: funding.stock };
}

async function recordCompletion(context, company, order, product) {
  const { simulationId, timeline } = context;
  await recordLedger({ simulationId, companyId: company.id, turn: timeline.turn, entryType: 'production', amount: -order.costNow, referenceType: 'order', referenceId: order.id, note: `${order.completedNow} x ${product.name}` });
  const reserved = order.contractBatchId ? order.completedNow : 0;
  const lotId = await insertLot({
    simulationId, companyId: company.id, productId: product.id, quantity: order.completedNow - reserved, reserved,
    unitCost: order.unitCost, date: timeline.date, turn: timeline.turn
  });
  if (order.contractBatchId) {
    await saveReservations(order.contractBatchId, [{ inventoryId: lotId, quantity: order.completedNow }]);
    await addBatchReadyQuantity(order.contractBatchId, order.completedNow);
  }
  await updateProduct(product.id, { cumulativeUnits: product.cumulativeUnits + order.completedNow });
  product.cumulativeUnits += order.completedNow;
}

// Udio kapaciteta kategorije koji je potez proveo za kupce: ugovori i dopuna zalihe modela koji se prodaje.
function resolveBuyerShare(orders, productsById, lines, category) {
  const capacity = lines.filter((line) => line.category === category).reduce((sum, line) => sum + line.capacityPoints, 0);
  const work = orders.filter((order) => order.completedNow > 0 && productsById.get(order.productId)?.category === category
    && (order.contractBatchId || productsById.get(order.productId).ordersLast4 > 0))
    .reduce((sum, order) => sum + order.completedNow * productsById.get(order.productId).workPoints, 0);
  return capacity > 0 ? work / capacity : 0;
}

async function runCompanyProduction(context, company, urgentBatchIds = new Set()) {
  const { timeline } = context;
  // Rad staje samo kad kupac ne placa; zastoj predaje vojsci ne zaustavlja proizvodnju (REQ-SW-223).
  const pausedBatches = new Set(context.contracts.filter((contract) => contract.status === 'paused_payment')
    .flatMap((contract) => contract.batches.map((batch) => batch.id)));
  const orders = context.orders.filter((order) => order.companyId === company.id && !pausedBatches.has(order.contractBatchId))
    .map((order) => ({ ...order, urgent: urgentBatchIds.has(order.contractBatchId) }));
  const lines = resolveAvailableLines(context.lines.filter((line) => line.companyId === company.id), timeline.turn);
  if (orders.length === 0 && lines.length === 0) return;

  const productsById = new Map(context.productViews.filter((product) => product.companyId === company.id).map((product) => [product.id, product]));
  const budget = await fundProduction(context, company, lines, orders, productsById);
  const result = executeProductionTurn({ lines, orders, productsById, budget });
  const touchedCategories = new Set();

  for (const order of result.orders) {
    const product = productsById.get(order.productId);
    const original = orders.find((entry) => entry.id === order.id);
    if (order.completedNow > 0) {
      await recordCompletion(context, company, order, product);
      touchedCategories.add(product.category);
    }
    if (order.completedNow > 0 || order.carriedWork !== original.carriedWork) {
      const completed = original.completed + order.completedNow;
      await updateOrderProgress(order.id, { completed, carriedWork: order.carriedWork, status: completed >= original.quantity ? 'done' : 'open' });
    }
  }

  for (const setup of result.setups) {
    const product = productsById.get(setup.productId);
    await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: timeline.turn, entryType: 'setup', amount: -resolveSetupCost(setup.category, setup.points, product.learningFactor), note: `Priprema linije za ${product.name}` });
  }

  for (const line of lines) {
    const used = result.lines.find((entry) => entry.id === line.id)?.usedPoints ?? 0;
    const next = {
      state: used > 0 || line.state === 'building' ? 'active' : line.state === 'active' ? 'idle' : line.state,
      idleTurns: used > 0 ? 0 : line.idleTurns + 1,
      currentProductId: result.lines.find((entry) => entry.id === line.id)?.currentProductId ?? null
    };
    await updateLine(line.id, next);
    // Operacije poteza odlucuju o konzervaciji iz stanja posle proizvodnje.
    const snapshot = context.lines.find((entry) => entry.id === line.id);
    if (snapshot) Object.assign(snapshot, { ...next, currentProductId: next.currentProductId ?? snapshot.currentProductId });
  }

  for (const category of touchedCategories) {
    const competency = context.competencies.find((entry) => entry.companyId === company.id && entry.category === category);
    if (!competency) continue;
    const gain = resolveProductionGain(competency.techLevel, resolveBuyerShare(result.orders, productsById, lines, category));
    await upsertCompetency(company.id, applyTechGain(competency, gain, timeline.turn));
  }
}

export { runCompanyProduction };
