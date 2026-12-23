import { isBaseBound } from '../../../shared/movement/index.js';
import { distanceKm } from './armyFormationPositionsUi.js';

// Prijedlog mjesta (REQ-SW-1377, REQ-SW-1434) kakav vide karta i ploča: ko, odakle, kuda, koliko i sa kojim naređenjem.
const NEUTRAL_COLOR = '#f4ecd2';

function orderOf(row, post) {
  if (isBaseBound(row.group.unitType)) return { type: 'rebase', targetCityId: post.cityId };
  return post.cityId === null ? { type: 'move', targetCell: post.cell } : { type: 'garrison', targetCityId: post.cityId };
}

// Mjesto bez grada se imenuje po najbližem gradu.
function createPlaceNames({ cities, airBases = [], positions }) {
  const nameByCell = new Map([...airBases, ...cities].map((entry) => [Number(entry.cell), entry.name]));
  const points = cities.map((city) => ({ name: city.name, point: positions.pointOf(city.cell) }));
  return (cell) => {
    if (nameByCell.has(cell)) return nameByCell.get(cell);
    const point = positions.pointOf(cell);
    const near = points.reduce((best, entry) => (!best || distanceKm(entry.point, point) < distanceKm(best.point, point) ? entry : best), null);
    return near ? `blizu: ${near.name}` : 'na terenu';
  };
}

// posts: [{ unitId, cell, cityId, isStaying, isOutside }]; occupants: ćelija -> tuđe jedinice (samo u miru, REQ-SW-1433).
function describePosts({ posts, rowById, nodeById, colorById, positions, cities, airBases, occupants = null }) {
  const nameOf = createPlaceNames({ cities, airBases, positions });
  const load = new Map(occupants);
  posts.forEach((post) => { if (post.cityId !== null) load.set(post.cell, (load.get(post.cell) ?? 0) + 1); });
  const units = posts.map((post) => {
    const row = rowById.get(post.unitId);
    const node = nodeById.get(post.unitId);
    const [from, to] = [positions.pointOf(node.cell), positions.pointOf(post.cell)];
    return {
      memberId: row.id, node, name: row.name, formationId: row.parentId, color: colorById.get(row.parentId) ?? NEUTRAL_COLOR, isStaying: post.isStaying,
      from, to, km: distanceKm(from, to), place: nameOf(post.cell), fromPlace: row.city, isShared: occupants !== null && load.get(post.cell) > 1, cityLoad: load.get(post.cell) ?? 0,
      isOutside: Boolean(post.isOutside), order: post.isStaying ? null : orderOf(row, post)
    };
  });
  const groups = [...new Set(units.map((unit) => unit.formationId))].map((id) => rowById.get(id))
    .map((row) => ({ id: row.id, name: row.name, color: colorById.get(row.id) ?? NEUTRAL_COLOR, units: units.filter((unit) => unit.formationId === row.id) }));
  return { units, groups, moves: units.filter((unit) => unit.order), stayCount: units.filter((unit) => unit.isStaying).length };
}

export { NEUTRAL_COLOR, describePosts };
