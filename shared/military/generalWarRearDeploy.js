import { isSameGeneralOrder, toUnitBlocks } from './generalBlocks.js';
import { planPeaceDeployment } from './generalPeacePlanner.js';

// U ratu jedinice koje nisu na frontu drze teritorijalni raspored formacija (Issue #690),
// koliko borba dozvoljava. Naredjenja fronta, rezerve i unutrasnje sigurnosti ostaju.

function warRearOrders(world, pool, goals, notes) {
  const ground = toUnitBlocks(world, pool.filter((block) => block.kind === 'ground'));
  if (!ground.length) return [];
  const { assignments, sectors } = planPeaceDeployment(world, ground, goals);
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const actions = assignments.flatMap(({ block, sector }) => {
    const payload = { type: 'garrison', targetCityId: sector.cityId };
    if (isSameGeneralOrder(block.unitIds.map((id) => units.get(id)), payload)) return [];
    return [{
      groupId: block.id, unitIds: block.unitIds, payload,
      reason: `${sector.label}: teritorijalni raspored u ratu`
    }];
  });
  if (assignments.length) {
    notes.push(`Rat: teritorijalni raspored pozadine ${assignments.length} jedinica`
      + ` (${sectors.filter(({ count }) => count > 0).length} gradova).`);
  }
  return actions;
}

export { warRearOrders };
