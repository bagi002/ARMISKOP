import { armyCategoryLabels } from './simulationArmyDetailsUi';

// Manjak naoruzanja u jedinicama po tipu (REQ-SW-465): zbir "nedostaje" iz formacijskih tablica jedinica,
// koliko pokriva Rezerva, koliko stize iz ugovora i koliko jos treba nabaviti.
function buildUnitShortage(army, incoming) {
  const groups = Array.isArray(army?.groups) ? army.groups : [];
  const units = groups.filter((group) => group.type === 'unit' && !group.isDefault && Array.isArray(group.capacity));
  const reserve = groups.find((group) => group.isDefault) ?? null;
  return armyCategoryLabels.map((category) => {
    const short = units
      .map((unit) => ({ unit, missing: Number(unit.capacity.find((row) => row.category === category.value)?.missing ?? 0) }))
      .filter((entry) => entry.missing > 0);
    const missing = short.reduce((sum, entry) => sum + entry.missing, 0);
    const inReserve = Number(reserve?.[category.key] ?? 0);
    const arriving = Number(incoming?.[category.key] ?? 0);
    return {
      ...category,
      missing,
      unitCount: short.length,
      fromReserve: Math.min(missing, inReserve),
      arriving,
      toBuy: Math.max(0, missing - inReserve - arriving)
    };
  }).filter((row) => row.missing > 0);
}

export { buildUnitShortage };
