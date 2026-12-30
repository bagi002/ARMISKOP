import { resolveArmyShortage, resolveShortageCover } from '../../../shared/military/armyShortagePolicy.js';
import { armyCategoryLabels } from './simulationArmyDetailsUi';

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
  return resolveArmyShortage(Array.isArray(army?.groups) ? army.groups : [], armyCategoryLabels, incoming);
}

export { addShortageCover, buildUnitShortage, resolveNodeOrdered, resolveShortageCover };
