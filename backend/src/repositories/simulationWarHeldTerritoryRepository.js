import { all } from '../config/database.js';

// Države jedne strane: aktivni učesnici i članice konfederacija koje su u ratu.
function listSideStateIds(participants, sideKey, confederationMembers) {
  return new Set(participants.filter((entry) => entry.side === sideKey && entry.status === 'active')
    .flatMap((entry) => [entry.stateId, ...(confederationMembers.get(entry.stateId) ?? []).map((member) => member.stateId)]));
}

// Zvanična zemlja jedne strane koju na mapi drži druga (REQ-SW-1451). Bitke susreta ne prenose teritoriju, pa se tok rata
// čita sa mape. Bez mape nema odgovora.
async function resolveHeldTerritory(simulationId, participants, confederationMembers) {
  const [map] = await all('SELECT cell_km2, holders, officials FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  if (!map) return null;
  const [sideA, sideB] = ['A', 'B'].map((key) => listSideStateIds(participants, key, confederationMembers));
  const holders = JSON.parse(map.holders);
  const cells = { A: 0, B: 0 };
  JSON.parse(map.officials).forEach((owner, index) => {
    const [official, holder] = [Number(owner), Number(holders[index])];
    if (sideA.has(holder) && sideB.has(official)) cells.A += 1;
    else if (sideB.has(holder) && sideA.has(official)) cells.B += 1;
  });
  const cellKm2 = Number(map.cell_km2);
  return { A: cells.A * cellKm2, B: cells.B * cellKm2 };
}

export { resolveHeldTerritory };
