import { SETUP_SHARES } from './companyConstants.js';

// Izvrsavanje rada jednog poteza (plan 5.6): ugovori pre zalihe, priprema pri promeni proizvoda,
// ostatak rada ostaje na nalogu; novac se trosi po zavrsenom komadu.
function resolveChangeKind(line, product, productsById) {
  const current = productsById.get(Number(line.currentProductId));

  if (!current) return 'restart';
  if (Number(current.id) === Number(product.id)) return null;
  return current.family === product.family ? 'version' : 'family';
}

// Hitna serija za drzavu u ratu bez pusaka ide ispred ostalih ugovora (REQ-SW-774).
// Probna serija novog proizvoda finansira se i radi kao ugovorni rad, odmah posle ugovora (REQ-SW-201).
function isCommittedOrder(order, productsById) {
  return Boolean(order.contractBatchId) || productsById.get(Number(order.productId))?.phase === 'trial';
}

function sortOrders(orders, productsById) {
  return [...orders].sort((left, right) => {
    const leftContract = left.contractBatchId ? 0 : isCommittedOrder(left, productsById) ? 1 : 2;
    const rightContract = right.contractBatchId ? 0 : isCommittedOrder(right, productsById) ? 1 : 2;
    return leftContract - rightContract
      || Number(Boolean(right.urgent)) - Number(Boolean(left.urgent))
      || Number(left.dueTurn ?? 9999) - Number(right.dueTurn ?? 9999)
      || Number(left.id) - Number(right.id);
  });
}

// Rad jednog naloga na jednoj liniji; vraca utrosene bodove.
function workOrderOnLine(order, line, product, funds, fundKey) {
  const workPerUnit = Math.max(1, Number(product.workPoints));
  const unitCost = Math.max(1, Number(order.unitCost));
  const remainingUnits = order.remaining - order.completedNow;
  const carried = Number(order.carriedWork || 0);
  const byWork = Math.floor((carried + line.pointsLeft) / workPerUnit);
  const units = Math.max(0, Math.min(byWork, remainingUnits, Math.floor(funds[fundKey] / unitCost)));
  let used = units > 0 ? units * workPerUnit - carried : 0;
  let carriedAfter = units > 0 ? 0 : carried;

  order.completedNow += units;
  order.costNow += units * unitCost;
  funds[fundKey] -= units * unitCost;

  // Delimican rad se nastavlja samo ako ima jos komada i novca za njihov zavrsetak.
  if (remainingUnits - units > 0 && funds[fundKey] >= unitCost) {
    const extra = Math.max(0, Math.min(line.pointsLeft - used, workPerUnit - 1 - carriedAfter));
    carriedAfter += extra;
    used += extra;
  }

  order.carriedWork = carriedAfter;
  return used;
}

// lines: [{id, category, availablePoints, currentProductId}], orders: [{id, productId, remaining, carriedWork, unitCost, contractBatchId, dueTurn}]
// productsById: Map(id -> {id, family, category, workPoints}); budget: { contract, stock }.
function executeProductionTurn({ lines, orders, productsById, budget }) {
  const lineState = lines.map((line) => ({ ...line, pointsLeft: Number(line.availablePoints || 0) }));
  const orderState = sortOrders(orders, productsById).map((order) => ({ ...order, completedNow: 0, costNow: 0 }));
  const funds = { contract: Number(budget?.contract || 0), stock: Number(budget?.stock || 0) };
  const setups = [];

  for (const order of orderState) {
    const product = productsById.get(Number(order.productId));
    if (!product || order.remaining <= 0) continue;
    const fundKey = isCommittedOrder(order, productsById) ? 'contract' : 'stock';

    for (const line of lineState.filter((entry) => entry.category === product.category)) {
      if (order.remaining - order.completedNow <= 0 || funds[fundKey] < Number(order.unitCost)) break;
      if (line.pointsLeft <= 0) continue;
      const changeKind = resolveChangeKind(line, product, productsById);

      if (changeKind) {
        const setupPoints = Math.min(line.pointsLeft, Number(line.availablePoints) * (SETUP_SHARES[changeKind] ?? 0));
        // Prebacivanje se ne placa za ostatak kapaciteta manji od komada ili cetvrtine linije (REQ-SW-223).
        const workPerUnit = Math.max(1, Number(product.workPoints));
        if (line.pointsLeft - setupPoints < Math.min(workPerUnit, Number(line.availablePoints) * 0.25)) continue;
        line.pointsLeft -= setupPoints;
        line.currentProductId = product.id;
        setups.push({ lineId: line.id, productId: product.id, category: product.category, points: setupPoints, kind: changeKind });
      }

      line.pointsLeft -= workOrderOnLine(order, line, product, funds, fundKey);
    }
  }

  return {
    orders: orderState,
    lines: lineState.map((line) => ({
      id: line.id,
      currentProductId: line.currentProductId,
      usedPoints: Number(line.availablePoints || 0) - Math.max(0, line.pointsLeft)
    })),
    setups,
    remainingFunds: funds
  };
}

export { executeProductionTurn, resolveChangeKind };
