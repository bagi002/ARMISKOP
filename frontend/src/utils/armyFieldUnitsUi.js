import { largestOf, pickNearbyCity } from '../../../shared/military/peaceCityPosts.js';
import { isBaseBound } from '../../../shared/movement/index.js';
import { distanceKm } from './armyFormationPositionsUi.js';
import { isOnTheWay } from './mapUnitOrdersUi.js';

// Bataljoni van grada u miru (REQ-SW-1433): ko je na terenu i u koji svoj grad može.

// Ćelija na kojoj jedinica stoji ili na koju je već krenula.
const goalCellOf = (node) => Number(isOnTheWay(node) ? node.order.path.at(-1) : node.cell);

function listOwnCities(record, stateIds) {
  return (record.cities ?? []).filter((city) => stateIds.has(Number(city.stateId)))
    .map((city) => ({ id: city.id, name: city.name, population: Number(city.population) || 0, cell: Number(city.cell) }));
}

// Koliko jedinica stoji u svakoj ćeliji ili ide u nju, bez onih koje raspored tek pomjera.
function countOccupants(nodes, stateIds, skippedIds = new Set()) {
  const occupants = new Map();
  nodes.filter((node) => node.type === 'unit' && node.cell !== null && stateIds.has(Number(node.stateId)) && !skippedIds.has(node.id))
    .forEach((node) => occupants.set(goalCellOf(node), (occupants.get(goalCellOf(node)) ?? 0) + 1));
  return occupants;
}

// Kopneni bataljon aktivnog sastava čiji položaj i cilj nisu grad. Jedinica u bici, gerila i ona poslata savezniku se ne broje.
function listFieldUnits({ rows, nodes, cities }) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const cityCells = new Set((cities ?? []).map((city) => Number(city.cell)));
  return rows.filter(({ kind, group }) => kind === 'unit' && group.zone === 'active' && group.engagedBattleId == null && !isBaseBound(group.unitType))
    .map((row) => ({ id: row.id, name: row.name, node: nodeById.get(row.id) }))
    .filter(({ node }) => node && node.cell !== null && !node.isGuerrilla && !node.deployment && !cityCells.has(goalCellOf(node)));
}

// Svaki ide u bliži slobodan grad; zauzet dolazi na red tek kada su slobodni daleko.
function planFieldReturn({ units, nodes, cities, stateIds, positions }) {
  if (!units.length || !cities.length || !positions) return [];
  const occupants = countOccupants(nodes, stateIds, new Set(units.map((unit) => unit.id)));
  const largest = largestOf(cities);
  return units.map((unit) => {
    const point = positions.pointOf(unit.node.cell);
    const city = pickNearbyCity({ point, cities, occupants, largest, pointOf: positions.pointOf, kmPerUnit: 1 });
    occupants.set(city.cell, (occupants.get(city.cell) ?? 0) + 1);
    return { ...unit, cityId: city.id, cityName: city.name, km: distanceKm(point, positions.pointOf(city.cell)) };
  });
}

export { countOccupants, goalCellOf, listFieldUnits, listOwnCities, planFieldReturn };
