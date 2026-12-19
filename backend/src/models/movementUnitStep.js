import {
  advanceUnitStep, findHexPath, isBaseBound, isMovingOrder, resolveFormationSpeed, resolveGuerrillaPursuitCell, resolveUnitSpeed
} from '../../../shared/movement/index.js';

// Korak jedne jedinice (REQ-SW-349): napredovanje po putanji i dolazak na cilj. Povlacenje (REQ-SW-356)
// ide samo preko svoje i saveznicke teritorije (friendlyOnly), a proboj iz okruzenja preko bilo kojeg kopna.
// Rezervni sastav (reserveMove) smije i preko teritorije sa pravom prolaza (REQ-SW-949).
function holdOrder(order) {
  const { forced, breakout, friendlyOnly, battleId, ...rest } = order ?? {};
  // completedFrom razlikuje izvrseno naredjenje od rucnog "Drzi poziciju" (general preuzima samo izvrsena, REQ-SW-391).
  const completedFrom = rest.completedFrom ?? (rest.type && rest.type !== 'hold' ? rest.type : null);
  return { ...rest, type: 'hold', path: null, unitTarget: null, completedFrom };
}

function applyFormationSpeeds(units) {
  const typesByFormation = new Map();
  units.forEach((unit) => {
    const key = unit.order?.formationId;
    if (key === null || key === undefined) return;
    if (!typesByFormation.has(key)) typesByFormation.set(key, []);
    typesByFormation.get(key).push(unit.unitType);
  });
  units.forEach((unit) => {
    const key = unit.order?.formationId;
    const speed = key === null || key === undefined ? resolveUnitSpeed(unit.unitType) : resolveFormationSpeed(typesByFormation.get(key));
    unit.speed = speed * (unit.speedFactor ?? 1);
  });
}

// Avijacija se ne krece kopnom; mijenja samo bazu (rebase).
function canMove(unit) {
  return !isBaseBound(unit.unitType) && isMovingOrder(unit.order) && (!unit.engaged || unit.order.type === 'retreat');
}

function arrive(unit, grid, access) {
  const { order } = unit;
  if (order.type === 'patrol' && order.target?.cells?.length === 2) {
    const patrolIndex = order.patrolIndex === 0 ? 1 : 0;
    const unitTarget = order.target.cells[patrolIndex];
    unit.order = { ...order, patrolIndex, unitTarget, path: findHexPath(grid, unit.cell, unitTarget, access) };
    if (!unit.order.path) unit.order = holdOrder(order);
    return;
  }
  if (order.type === 'garrison' || (order.type === 'attack' && order.target?.groupId)) {
    unit.order = { ...order, path: [unit.cell] };
    return;
  }
  unit.order = holdOrder(order);
}

// Napad na jedinicu prati njenu trenutnu celiju; gerilu samo dok je uocena (REQ-SW-1171).
function refreshAttackTarget(unit, context) {
  const groupId = unit.order.target?.groupId;
  if (!groupId) return true;
  const target = context.unitsById.get(groupId);
  if (!target) return false;
  const cell = resolveGuerrillaPursuitCell({
    grid: context.grid, relations: context.relations, attacker: unit, target, units: context.units ?? []
  });
  if (unit.order.unitTarget !== cell) unit.order = { ...unit.order, unitTarget: cell, path: null };
  return true;
}

function resolveAccess(unit, context) {
  if (unit.order.breakout) return context.landAccess;
  if (unit.order.reserveMove && context.reserveAccessFor) return context.reserveAccessFor(unit.stateId);
  if (unit.order.friendlyOnly) return context.friendlyAccessFor(unit.stateId);
  return context.accessFor(unit.stateId);
}

function stepUnit(unit, context) {
  const { grid } = context;
  const access = resolveAccess(unit, context);
  if (!refreshAttackTarget(unit, context)) {
    unit.order = holdOrder(unit.order);
    return;
  }
  let { path } = unit.order;
  if (!path || path[0] !== unit.cell) path = findHexPath(grid, unit.cell, unit.order.unitTarget, access);
  if (!path) {
    unit.order = holdOrder(unit.order);
    return;
  }
  unit.path = path;
  if (path.length > 1) advanceUnitStep(unit, access);
  if (unit.blocked) {
    unit.blocked = false;
    unit.path = findHexPath(grid, unit.cell, unit.order.unitTarget, access);
    if (!unit.path) {
      unit.order = holdOrder(unit.order);
      return;
    }
  }
  unit.order = { ...unit.order, path: unit.path };
  if (unit.path.length <= 1) arrive(unit, grid, access);
}

export { applyFormationSpeeds, canMove, holdOrder, stepUnit };
