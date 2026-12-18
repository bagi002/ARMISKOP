import { holderOf, nearestBy } from './generalGeometry.js';
import { moveAction } from './generalSectorAssign.js';

// Jedinice bez zadatka u ratu (REQ-SW-903, Issue #396). Sektori se racunaju svaki potez iznova, pa jedinica
// koja vise nije potrebna ne smije nastaviti po starom nalogu generala (npr. pokret ka dalekom gradu iz
// ranijeg plana). Na svojoj teritoriji staje; van nje se vraca u najblizi svoj grad.
const STALE_ORDER_TYPES = new Set(['move', 'attack']);

function isOwn(world, cell) {
  return world.ownStates.has(holderOf(world, cell));
}

function hasStaleGeneralOrder(units) {
  return units.some((unit) => unit.order?.issuedBy === 'general' && STALE_ORDER_TYPES.has(unit.order.type));
}

// blocks: slobodni blokovi; actions: vec izdata naredjenja ovog poteza (blok sa naredjenjem se preskace).
function idleWarOrders(world, blocks, actions) {
  const ordered = new Set(actions.flatMap((action) => action.unitIds ?? []));
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const ownCities = world.cities.filter((city) => isOwn(world, city.cell));
  const result = [];
  blocks.filter((block) => block.kind === 'ground' && !block.unitIds.some((id) => ordered.has(id))).forEach((block) => {
    const members = block.unitIds.map((id) => units.get(id)).filter(Boolean);
    if (!hasStaleGeneralOrder(members)) return;
    if (isOwn(world, block.cell)) {
      result.push({ groupId: block.id, unitIds: block.unitIds, payload: { type: 'hold' }, reason: 'Bez zadatka u ovom potezu: staje na svojoj teritoriji' });
      return;
    }
    const city = nearestBy(world, block.cell, ownCities);
    if (city) result.push(moveAction(block, city.item.cell, `Bez zadatka: povratak na svoju teritoriju (${city.item.name})`));
    // Bez ijednog svog grada (npr. ustanici, Issue #409): staje, umjesto da nastavi stari daleki nalog.
    else result.push({ groupId: block.id, unitIds: block.unitIds, payload: { type: 'hold' }, reason: 'Bez zadatka i bez svog grada: staje' });
  });
  return result;
}

export { idleWarOrders };
