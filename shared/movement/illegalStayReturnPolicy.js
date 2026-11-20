import { neighborIndex } from '../map/hexGrid.js';
import { isMovingOrder } from './unitOrders.js';
import { isBaseBound } from './unitSpeedPolicy.js';

// Automatski povratak sa zabranjene teritorije (REQ-SW-568): posle mira (ili gubitka
// prolaza) kopnena jedinica na celiji van territoryAccess ide ka najblizoj dozvoljenoj.
// Preferira put samo preko dozvoljenih celija; ako je odsjecena, probija se preko kopna.

function searchFrom(grid, startCell, canEnter, isGoal) {
  const parent = new Map([[startCell, -1]]);
  const queue = [startCell];
  for (let index = 0; index < queue.length; index += 1) {
    const cell = queue[index];
    if (cell !== startCell && isGoal(cell)) return { goal: cell, parent };
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(grid, cell, direction);
      if (next < 0 || parent.has(next) || !canEnter(next)) continue;
      parent.set(next, cell);
      queue.push(next);
    }
  }
  return { goal: null, parent };
}

function buildPath(parent, goal) {
  const path = [];
  for (let cell = goal; cell !== -1; cell = parent.get(cell)) path.push(cell);
  return path.reverse();
}

function resolveIllegalStayReturnPlan({ grid, holderByCell, isAllowed, startCell }) {
  if (!Number.isInteger(startCell) || isAllowed(startCell)) return null;
  const viaAllowed = searchFrom(grid, startCell, isAllowed, isAllowed);
  if (viaAllowed.goal !== null) {
    return { cell: viaAllowed.goal, path: buildPath(viaAllowed.parent, viaAllowed.goal), breakout: false };
  }
  const isLand = (cell) => holderByCell.has(cell);
  const viaLand = searchFrom(grid, startCell, isLand, isAllowed);
  if (viaLand.goal !== null) {
    return { cell: viaLand.goal, path: buildPath(viaLand.parent, viaLand.goal), breakout: true };
  }
  return null;
}

function needsIllegalStayReturn(unit, isAllowed) {
  if (!unit || unit.engaged || isBaseBound(unit.unitType) || !Number.isInteger(unit.cell)) return false;
  if (isAllowed(unit.cell)) return false;
  const order = unit.order;
  if (order?.forced && order.type === 'retreat' && !order.illegalStayReturn) return false;
  if (order?.illegalStayReturn && Number.isInteger(order.unitTarget) && isAllowed(order.unitTarget)) return false;
  if (isMovingOrder(order) && Number.isInteger(order.unitTarget) && isAllowed(order.unitTarget)) return false;
  return true;
}

function buildIllegalStayReturnOrder(plan) {
  return {
    type: 'retreat',
    target: { cell: plan.cell },
    unitTarget: plan.cell,
    path: plan.path,
    formationId: null,
    issuedBy: 'system',
    forced: true,
    illegalStayReturn: true,
    breakout: Boolean(plan.breakout),
    friendlyOnly: false,
    patrolIndex: 0
  };
}

export {
  buildIllegalStayReturnOrder,
  needsIllegalStayReturn,
  resolveIllegalStayReturnPlan
};
