import { buildSubdivisionLayout, createHexGrid, memberLayoutKey, subdivisionSeed } from '../../../shared/map/index.js';
import { createMapDomain } from '../models/simulationMapModel.js';
import { findSimulationMap, saveMapOwnership } from './simulationMapRepository.js';

function nearestReassignedHolder(domain, holders, reassigned, local) {
  let best = null;
  let bestDistance = Infinity;
  reassigned.forEach((candidate) => {
    const distance = (domain.x[candidate] - domain.x[local]) ** 2 + (domain.y[candidate] - domain.y[local]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = holders[candidate];
    }
  });
  return best;
}

// Celije drzave koja postaje konfederacija dele se na nove clanice po
// rasporedu koji je korisnik uredio (isti algoritam kao pregled).
async function splitStateOnMap({ simulationId, stateId, members, anchors }) {
  const map = await findSimulationMap(simulationId);
  if (!map) return;

  const domain = createMapDomain(map);
  const heldLocals = [];
  map.holders.forEach((holder, local) => {
    if (holder === stateId) heldLocals.push(local);
  });
  if (heldLocals.length === 0) return;

  const layoutMembers = members.map((member, index) => ({ key: memberLayoutKey(index), km2: member.km2, stateId: member.stateId }))
    .filter((member) => member.km2 > 0);
  const territorialMembers = layoutMembers.length > 0 ? layoutMembers : [{ ...members[0], key: memberLayoutKey(0), km2: 1 }];
  const layout = buildSubdivisionLayout({
    grid: createHexGrid(map.cols, map.rows),
    cells: heldLocals.map((local) => map.landCells[local]),
    states: territorialMembers.map((member) => ({ key: member.key, km2: member.km2 })),
    anchors,
    seed: subdivisionSeed(map.seed, stateId)
  });
  const stateIdByKey = new Map(territorialMembers.map((member) => [member.key, member.stateId]));

  heldLocals.forEach((local, index) => {
    const memberId = stateIdByKey.get(layout.keys[index]);
    map.holders[local] = memberId;
    if (map.officials[local] === stateId) map.officials[local] = memberId;
  });
  map.officials.forEach((official, local) => {
    if (official === stateId) map.officials[local] = nearestReassignedHolder(domain, map.holders, heldLocals, local);
  });

  await saveMapOwnership(map);
}

// Rucna podjela: svaka clanica dobija unaprijed izabrane local indekse (REQ-SW-690).
async function splitStateOnMapByCells({ simulationId, stateId, assignments }) {
  const map = await findSimulationMap(simulationId);
  if (!map) return;

  const domain = createMapDomain(map);
  const heldLocals = [];
  map.holders.forEach((holder, local) => {
    if (Number(holder) === Number(stateId)) heldLocals.push(local);
  });
  if (heldLocals.length === 0) return;

  const reassigned = [];
  for (const entry of assignments) {
    for (const local of entry.locals) {
      map.holders[local] = Number(entry.stateId);
      if (Number(map.officials[local]) === Number(stateId)) map.officials[local] = Number(entry.stateId);
      reassigned.push(local);
    }
  }
  map.officials.forEach((official, local) => {
    if (Number(official) === Number(stateId)) {
      map.officials[local] = nearestReassignedHolder(domain, map.holders, reassigned, local);
    }
  });

  await saveMapOwnership(map);
}

export { splitStateOnMap, splitStateOnMapByCells };
