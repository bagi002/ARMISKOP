import { WEAPON_CATEGORY_ORDER, resolveUnitCapacity } from './unitFormationPolicy.js';

// Raspodjela naoruzanja pri pretvaranju jedinice u holding (REQ-SW-342, REQ-SW-345): puske se dijele prve,
// jer naoruzani vojnici odredjuju mjesto za ostalo naoruzanje; svaka kategorija se dijeli
// do formacijske tablice novih jedinica, uvijek jedinici sa najvise slobodnog mjesta, najjace prvo;
// ono sto ne stane ide u Rezervu vojske. Zaokruzivanje tablice po jedinici moze dati manje mjesta od
// izvorne jedinice (600 pjesadije = 3 PVO, 2 x 300 = 1 + 1), pa ostatak nije greska.
function resolveFreeRoom(capacity, used, category) {
  if (!capacity) return Infinity;
  return Math.max(0, (capacity[category] ?? 0) - (used[category] ?? 0));
}

// stacks: [{ id, category, quantity, unitPoints }], units: [{ unitType, personnel }].
// Vraca { allocations: [{ [stackId]: kolicina }], reserveByStackId: { [stackId]: kolicina } }.
function planConversionDistribution(stacks, units) {
  const used = units.map(() => ({}));
  const allocations = units.map(() => ({}));
  const reserveByStackId = {};
  const categories = [...new Set([...WEAPON_CATEGORY_ORDER, ...stacks.map((stack) => stack.category)])];

  for (const category of categories) {
    const capacities = units.map((unit, index) => resolveUnitCapacity(unit.unitType, unit.personnel, used[index].small_arms ?? 0));
    const ordered = stacks
      .filter((stack) => stack.category === category)
      .sort((left, right) => Number(right.unitPoints ?? 0) - Number(left.unitPoints ?? 0) || Number(left.id) - Number(right.id));
    for (const stack of ordered) {
      let remaining = Math.max(0, Math.floor(Number(stack.quantity) || 0));
      while (remaining > 0 && units.length > 0) {
        let best = -1;
        let bestRoom = 0;
        units.forEach((_unit, index) => {
          const room = resolveFreeRoom(capacities[index], used[index], category);
          const assigned = used[index][category] ?? 0;
          const bestAssigned = best < 0 ? Infinity : used[best][category] ?? 0;
          if (room > bestRoom || (room === bestRoom && room > 0 && assigned < bestAssigned)) {
            best = index;
            bestRoom = room;
          }
        });
        if (best < 0) break;
        const take = Number.isFinite(bestRoom) ? Math.min(remaining, Math.max(1, Math.floor(bestRoom / 2)), bestRoom) : Math.ceil(remaining / units.length);
        allocations[best][stack.id] = (allocations[best][stack.id] ?? 0) + take;
        used[best][category] = (used[best][category] ?? 0) + take;
        remaining -= take;
      }
      if (remaining > 0) reserveByStackId[stack.id] = remaining;
    }
  }
  return { allocations, reserveByStackId };
}

// Prekoracenja tablice u rucnoj raspodjeli: [{ unitIndex, category, assigned, maximum }].
function findCapacityViolations(stacks, units, quantitiesByUnit) {
  const violations = [];
  units.forEach((unit, unitIndex) => {
    const assignedByCategory = {};
    for (const stack of stacks) {
      const quantity = Number(quantitiesByUnit[unitIndex]?.[stack.id] ?? 0);
      if (quantity > 0) assignedByCategory[stack.category] = (assignedByCategory[stack.category] ?? 0) + quantity;
    }
    const capacity = resolveUnitCapacity(unit.unitType, unit.personnel, assignedByCategory.small_arms ?? 0);
    if (!capacity) return;
    for (const [category, assigned] of Object.entries(assignedByCategory)) {
      if (assigned > (capacity[category] ?? 0)) violations.push({ unitIndex, category, assigned, maximum: capacity[category] ?? 0 });
    }
  });
  return violations;
}

export { findCapacityViolations, planConversionDistribution };
