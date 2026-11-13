import { armyCategoryLabels } from './simulationArmyDetailsUi';
import { resolveSubtreeGroupIds } from './armyWeaponTreeUi';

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

// Manjak u podstablu jednog holdinga (REQ-SW-477): zbir "nedostaje" jedinica ispod cvora po tipu,
// broj jedinica sa manjkom i koliko od toga trenutno ima u Rezervi vojske. holdingId null = cijela vojska (REQ-SW-483).
function buildHoldingShortage(index, holdingId) {
  const groups = Array.isArray(index?.groups) ? index.groups : [];
  const subtree = holdingId === null ? null : resolveSubtreeGroupIds(index?.childrenByParent ?? new Map(), holdingId);
  const units = groups.filter((group) => (!subtree || subtree.has(Number(group.id))) && group.type === 'unit' && !group.isDefault && Array.isArray(group.capacity));
  const reserve = groups.find((group) => group.isDefault) ?? null;
  return armyCategoryLabels.map((category) => {
    const missingByUnit = units.map((unit) => Number(unit.capacity.find((row) => row.category === category.value)?.missing ?? 0));
    const missing = missingByUnit.reduce((sum, value) => sum + value, 0);
    return {
      ...category,
      missing,
      unitCount: missingByUnit.filter((value) => value > 0).length,
      inReserve: Math.min(missing, Number(reserve?.[category.key] ?? 0))
    };
  }).filter((row) => row.missing > 0);
}

export { buildHoldingShortage, buildUnitShortage };
