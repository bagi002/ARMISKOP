import { neighborIndex } from '../../../../shared/map/index.js';
import { all } from '../../config/database.js';
import { nearestCityOfCell } from '../../models/armyLocationModel.js';

// Ulazi predaje federalne teritorije (REQ-SW-772, REQ-SW-807): clanice, protivnici i oblasti.
async function loadMembersByConfederation(simulationId) {
  const rows = await all(
    `SELECT m.confederation_state_id, m.member_state_id FROM simulation_confederation_members m
     INNER JOIN simulation_states k ON k.id = m.confederation_state_id AND k.absorbed_into_state_id IS NULL
     WHERE m.simulation_id = ? ORDER BY m.member_state_id;`,
    [simulationId]
  );
  const members = new Map();
  rows.forEach((row) => {
    const key = Number(row.confederation_state_id);
    members.set(key, [...(members.get(key) ?? []), Number(row.member_state_id)]);
  });
  return members;
}

// Protivnici u ratovima u kojima je konfederacija ucesnik; protivnicka konfederacija ukljucuje svoje clanice.
function resolveOpponents(wars, confederationId, membersOf) {
  const opponents = new Set();
  wars.forEach(({ sides }) => {
    const opposite = sides.A.includes(confederationId) ? sides.B : sides.B.includes(confederationId) ? sides.A : [];
    opposite.forEach((stateId) => [stateId, ...(membersOf.get(stateId) ?? [])].forEach((id) => opponents.add(id)));
  });
  return opponents;
}

// Celije koje je konfederacija zadrzala mirom (aneksija okupacione zone): celija -> raniji zvanicni vlasnik.
async function loadPeaceKeptCells(simulationId) {
  const rows = await all(
    `SELECT holder_state_id, official_state_id, map_cells FROM simulation_war_peace_zone_settlements
     WHERE simulation_id = ? AND decision = 'annex' ORDER BY id;`,
    [simulationId]
  );
  const kept = new Map();
  rows.forEach((row) => {
    let cells = [];
    try { cells = JSON.parse(row.map_cells ?? '[]'); } catch { cells = []; }
    cells.forEach((cell) => kept.set(`${Number(row.holder_state_id)}:${Number(cell)}`, Number(row.official_state_id)));
  });
  return kept;
}

// Oblasti: celije istog (ranijeg) zvanicnog vlasnika sa istim najblizim gradom. Zvanicno federalne celije
// ulaze samo ako ih je konfederacija dobila mirom; ostale je GM dodijelio i ostaju federalne.
function collectRegions({ map, grid, holderByCell, cities, peaceKept }, confederationId) {
  const regions = new Map();
  map.landCells.forEach((value, local) => {
    const cell = Number(value);
    let official = Number(map.officials[local]);
    if (Number(map.holders[local]) !== confederationId) return;
    if (official === confederationId) {
      official = peaceKept.get(`${confederationId}:${cell}`);
      if (!official) return;
    }
    const cityId = Number(nearestCityOfCell(grid, cities, cell)?.id ?? 0);
    const key = `${official}:${cityId}`;
    if (!regions.has(key)) regions.set(key, { key, officialStateId: official, cityId, locals: [], borders: new Map() });
    const region = regions.get(key);
    region.locals.push(local);
    for (let direction = 0; direction < 6; direction += 1) {
      const holder = holderByCell.get(neighborIndex(grid, cell, direction));
      if (holder !== undefined) region.borders.set(holder, (region.borders.get(holder) ?? 0) + 1);
    }
  });
  return [...regions.values()];
}

export { collectRegions, loadMembersByConfederation, loadPeaceKeptCells, resolveOpponents };
