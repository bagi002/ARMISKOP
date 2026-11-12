import {
  DEFAULT_BATTLE_RULES, MOVEMENT_STEPS_PER_TURN, createCellAccess, isRetreatOrder, resolveBattleContacts, resolveCityFalls,
  resolveOwnStates, resolvePockets, resolveZoneOfControl
} from '../../../shared/movement/index.js';
import { applyFormationSpeeds, canMove, stepUnit } from './movementUnitStep.js';

// Kretanje u potezu (REQ-SW-349, REQ-SW-350, REQ-SW-353, REQ-SW-355), bez baze: 12 koraka; posle svakog
// koraka zona kontrole, pad gradova, pridruzivanja bitkama i nove bitke; na kraju dzepovi.
// units: [{ id, stateId, unitType, cell, progress, order, engaged, canCapture, canFight }].
// Vraca { changes: [{ cell, from, to }], created: [bitka], joins: [{ unitId, battleKey, role }] }.
function applyChanges(holderByCell, changes, collected) {
  changes.forEach((change) => {
    holderByCell.set(change.cell, change.to);
    collected.push(change);
  });
}

function createAccessCaches(holderByCell, relations) {
  const accessCache = new Map();
  const friendlyCache = new Map();
  return {
    accessFor: (stateId) => {
      if (!accessCache.has(stateId)) accessCache.set(stateId, createCellAccess(holderByCell, relations, stateId));
      return accessCache.get(stateId);
    },
    friendlyAccessFor: (stateId) => {
      if (!friendlyCache.has(stateId)) {
        const friendly = resolveOwnStates(relations, stateId);
        (relations.allies?.[String(stateId)] ?? []).forEach((ally) => friendly.add(Number(ally)));
        friendlyCache.set(stateId, (cell) => friendly.has(Number(holderByCell.get(cell))));
      }
      return friendlyCache.get(stateId);
    },
    landAccess: (cell) => holderByCell.has(cell)
  };
}

function resolveStepEvents(units, context, battles, collected, nextKey) {
  units.forEach((unit) => { unit.retreating = isRetreatOrder(unit.order); });
  const capturing = units.filter((unit) => unit.canCapture && !unit.retreating);
  applyChanges(context.holderByCell, resolveZoneOfControl({ ...context, units: capturing }), collected.changes);
  applyChanges(context.holderByCell, resolveCityFalls({ ...context, units, cityCells: [...context.cityCells] }), collected.changes);
  const { joins, created } = resolveBattleContacts({ ...context, units, battles, nextKey });
  collected.joins.push(...joins);
  collected.created.push(...created);
}

// context: { grid, holderByCell, relations, captureStateOf, cityCells, anchorCellByState, cityCellsByState,
//   battles?: [{ key, warId, centerCell, attackerStates, defenderStates }], wars?: [{ warId, A, B }], rules? }.
function runMovementTurn(units, context) {
  const { grid, relations } = context;
  const fullContext = { ...context, rules: context.rules ?? DEFAULT_BATTLE_RULES, wars: context.wars ?? [] };
  const battles = [...(context.battles ?? [])];
  const collected = { changes: [], joins: [], created: [] };
  let createdCount = 0;
  const nextKey = () => {
    createdCount += 1;
    return `new:${createdCount}`;
  };
  const unitsById = new Map(units.map((unit) => [unit.id, unit]));
  units.filter((unit) => unit.order?.type === 'rebase').forEach((unit) => {
    if (Number.isInteger(unit.order.unitTarget)) unit.cell = unit.order.unitTarget;
    unit.order = null;
  });
  applyFormationSpeeds(units);
  const stepContext = { grid, unitsById, ...createAccessCaches(context.holderByCell, relations) };

  for (let step = 0; step < MOVEMENT_STEPS_PER_TURN; step += 1) {
    units.filter(canMove).forEach((unit) => stepUnit(unit, stepContext));
    resolveStepEvents(units, fullContext, battles, collected, nextKey);
  }

  const unitCellsByState = new Map();
  units.forEach((unit) => {
    (relations.ownStates[String(unit.stateId)] ?? [unit.stateId]).forEach((stateId) => {
      if (!unitCellsByState.has(Number(stateId))) unitCellsByState.set(Number(stateId), new Set());
      unitCellsByState.get(Number(stateId)).add(unit.cell);
    });
  });
  applyChanges(context.holderByCell, resolvePockets({ ...context, unitCellsByState }), collected.changes);
  return collected;
}

export { runMovementTurn };
