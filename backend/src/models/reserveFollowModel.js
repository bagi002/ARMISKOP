import { createReserveAccess, findHexPath, hexDistance, isBaseBound, resolveOwnStates } from '../../../shared/movement/index.js';

// Rezervni sastav uz naredjenje igraca (REQ-SW-949): kopnena jedinica ide u svoj grad najblizi izabranom
// cilju (ili u sam cilj ako je to njen grad), preko teritorije iz createReserveAccess. Grad bez puta se preskace.
const MAX_CITY_ATTEMPTS = 6;

function resolveReserveCities({ context, relations, stateId, cities, cell }) {
  const own = resolveOwnStates(relations, stateId);
  return cities
    .map((city) => ({ id: Number(city.id), name: city.name, cell: Number(city.map_cell) }))
    .filter((city) => own.has(Number(context.holderByCell.get(city.cell))))
    .sort((left, right) => hexDistance(context.grid, cell, left.cell) - hexDistance(context.grid, cell, right.cell))
    .slice(0, MAX_CITY_ATTEMPTS);
}

// Vraca { moves: [{ row, city, path }], air, noPath }.
function planReserveFollow({ context, relations, stateId, cities, cell: targetCell, rows }) {
  const ground = rows.filter((row) => !isBaseBound(row.unit_type));
  const candidates = ground.length ? resolveReserveCities({ context, relations, stateId, cities, cell: targetCell }) : [];
  const isFriendly = createReserveAccess(context.holderByCell, relations, stateId);
  const moves = [];
  for (const row of ground) {
    for (const city of candidates) {
      const path = findHexPath(context.grid, Number(row.map_cell), city.cell, isFriendly);
      if (!path) continue;
      moves.push({ row, city, path });
      break;
    }
  }
  return { moves, air: rows.length - ground.length, noPath: ground.length - moves.length };
}

function countByCity(moves) {
  const counts = new Map();
  moves.forEach(({ city }) => counts.set(city.name, (counts.get(city.name) ?? 0) + 1));
  return [...counts].map(([city, count]) => ({ city, count }));
}

export { countByCity, planReserveFollow, resolveReserveCities };
