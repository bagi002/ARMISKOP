import { all, run } from '../config/database.js';
import { createMapDomain, toLocals } from '../models/simulationMapModel.js';
import { findSimulationMap, saveMapOwnership } from './simulationMapRepository.js';

// Drzave na istoj strani rata (aktivni ucesnici i clanice njihovih konfederacija).
async function loadWarSideStateIds(warId, side) {
  const rows = await all(
    `
      SELECT p.state_id, m.member_state_id
      FROM simulation_war_participants p
      LEFT JOIN simulation_confederation_members m ON m.confederation_state_id = p.state_id
      WHERE p.war_id = ? AND p.side = ? AND p.status = 'active' AND p.state_id IS NOT NULL;
    `,
    [warId, side]
  );
  const stateIds = new Set();
  rows.forEach((row) => {
    stateIds.add(Number(row.state_id));
    if (row.member_state_id !== null) stateIds.add(Number(row.member_state_id));
  });
  return stateIds;
}

async function moveTerritoryKm2(fromStateId, toStateId, amount) {
  const [row] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [fromStateId]);
  const moved = Math.max(0, Math.min(amount, Number(row?.territories ?? 0)));
  if (moved === 0) return 0;
  await run('UPDATE simulation_states SET territories = territories - ? WHERE id = ?;', [moved, fromStateId]);
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [moved, toStateId]);
  return moved;
}

// Celije koje je pobednik bitke osvojio, a zvanicno pripadaju njegovom savezniku (ista strana rata),
// vracaju se savezniku zajedno sa km2 (REQ-SW-133). Vraca [{ stateId, km2 }] po savezniku.
async function returnAlliedTerritory({ simulationId, warId, gainingSide, gainingStateId, cells }) {
  if (!cells?.length || !gainingSide) return [];
  const allies = await loadWarSideStateIds(warId, gainingSide);
  allies.delete(Number(gainingStateId));
  if (allies.size === 0) return [];

  const map = await findSimulationMap(simulationId);
  if (!map) return [];
  const cellsByAlly = new Map();
  toLocals(createMapDomain(map), cells).forEach((local) => {
    const official = Number(map.officials[local]);
    if (map.holders[local] !== Number(gainingStateId) || !allies.has(official)) return;
    map.holders[local] = official;
    cellsByAlly.set(official, (cellsByAlly.get(official) ?? 0) + 1);
  });
  if (cellsByAlly.size === 0) return [];

  await saveMapOwnership(map);
  const returns = [];
  for (const [allyId, count] of cellsByAlly) {
    const km2 = await moveTerritoryKm2(Number(gainingStateId), allyId, count * map.cellKm2);
    if (km2 > 0) returns.push({ stateId: allyId, km2 });
  }
  return returns;
}

export { loadWarSideStateIds, moveTerritoryKm2, returnAlliedTerritory };
