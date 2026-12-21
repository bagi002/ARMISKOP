import { armyCategoryLabels } from './simulationArmyDetailsUi';
import { resolveSubtreeGroupIds } from './armyWeaponTreeUi';

// Šta pokriva manjak (REQ-SW-1335): Rezerva, naručeno koje još nije stiglo i ono što zaista treba nabaviti.
function resolveShortageCover(missing, inReserve, ordered) {
  const reserve = Math.max(0, Number(inReserve) || 0);
  const arriving = Math.max(0, Number(ordered) || 0);
  return { fromReserve: Math.min(missing, reserve), arriving, toBuy: Math.max(0, missing - reserve - arriving) };
}

// Naručeno za čvor: serije za njegove jedinice i serije koje stižu u Rezervu, jer se odatle popunjava cijela vojska.
function resolveNodeOrdered(incomingByNode, node, reserveId, countKey) {
  const own = Number(incomingByNode?.get(node.isArmyRoot ? node.id : Number(node.id))?.[countKey] ?? 0);
  if (node.isArmyRoot || node.isDefault || reserveId === null || reserveId === undefined) return own;
  return own + Number(incomingByNode?.get(Number(reserveId))?.[countKey] ?? 0);
}

// Pločice kategorija čvora dopunjene pokrićem manjka.
function addShortageCover(tiles, { node, groups, incomingByNode }) {
  const reserve = (groups ?? []).find((group) => group.isDefault) ?? null;
  return tiles.map((tile) => {
    // Popunjena jedinica ne pokazuje narudžbe cijele vojske, samo svoje.
    const sharedReserveId = tile.missing > 0 ? reserve?.id : null;
    const ordered = resolveNodeOrdered(incomingByNode, node, sharedReserveId, tile.key);
    return { ...tile, ...resolveShortageCover(tile.missing, reserve?.[tile.key], ordered) };
  });
}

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
      ...resolveShortageCover(missing, inReserve, arriving)
    };
  }).filter((row) => row.missing > 0);
}

// Manjak u podstablu jednog holdinga (REQ-SW-477): zbir "nedostaje" jedinica ispod cvora po tipu,
// broj jedinica sa manjkom i koliko od toga trenutno ima u Rezervi vojske. holdingId null = cijela vojska (REQ-SW-483).
function buildHoldingShortage(index, holdingId, incomingByNode = null, rootNodeId = 'army-root') {
  const groups = Array.isArray(index?.groups) ? index.groups : [];
  const subtree = holdingId === null ? null : resolveSubtreeGroupIds(index?.childrenByParent ?? new Map(), holdingId);
  const units = groups.filter((group) => (!subtree || subtree.has(Number(group.id))) && group.type === 'unit' && !group.isDefault && Array.isArray(group.capacity));
  const reserve = groups.find((group) => group.isDefault) ?? null;
  return armyCategoryLabels.map((category) => {
    const missingByUnit = units.map((unit) => Number(unit.capacity.find((row) => row.category === category.value)?.missing ?? 0));
    const missing = missingByUnit.reduce((sum, value) => sum + value, 0);
    const node = holdingId === null ? { id: rootNodeId, isArmyRoot: true } : { id: holdingId };
    return {
      ...category,
      missing,
      unitCount: missingByUnit.filter((value) => value > 0).length,
      ...resolveShortageCover(missing, reserve?.[category.key], resolveNodeOrdered(incomingByNode, node, reserve?.id, category.key))
    };
  }).filter((row) => row.missing > 0);
}

// Pregled: jedan red po kategoriji sa sastavom, poenima i pokrićem manjka, i zbir za dno tabele.
function buildCategoryLedger(categories, shortage) {
  const byValue = new Map(shortage.map((row) => [row.value, row]));
  const rows = categories.map((category) => {
    const short = byValue.get(category.value);
    return {
      ...category,
      incomingPoints: Number(category.incomingPoints) || 0,
      plannedPoints: Number(category.plannedPoints ?? category.points) || 0,
      plannedShare: Number(category.plannedShare ?? category.share) || 0,
      missing: short?.missing ?? 0,
      shortUnits: short?.unitCount ?? 0,
      fromReserve: short?.fromReserve ?? 0,
      toBuy: short?.toBuy ?? 0
    };
  });
  const sum = (key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);
  return {
    rows,
    total: Object.fromEntries(['quantity', 'points', 'incomingPoints', 'plannedPoints', 'missing', 'fromReserve', 'incoming', 'toBuy'].map((key) => [key, sum(key)]))
  };
}

export { addShortageCover, buildCategoryLedger, buildHoldingShortage, buildUnitShortage, resolveNodeOrdered, resolveShortageCover };
