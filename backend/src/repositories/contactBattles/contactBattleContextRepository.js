import { all } from '../../config/database.js';
import { listWarsSuspendedForRound } from '../simulationWarCeasefireRepository.js';

// Aktivne bitke susreta i ratovi za model kretanja (REQ-SW-353). Strane rata se sire na clanice
// konfederacija (membersOf); ratovi pod primirjem ne pokrecu nove bitke.
function expandStates(stateIds, membersOf) {
  const result = new Set();
  stateIds.forEach((stateId) => {
    result.add(Number(stateId));
    (membersOf.get(Number(stateId)) ?? []).forEach((member) => result.add(Number(member)));
  });
  return result;
}

async function listActiveWarSides(simulationId, membersOf) {
  const rows = await all(
    `SELECT p.war_id, p.side, p.state_id FROM simulation_war_participants p
     INNER JOIN simulation_wars w ON w.id = p.war_id
     WHERE p.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IS NOT NULL
     ORDER BY p.war_id ASC, p.id ASC;`,
    [simulationId]
  );
  const byWar = new Map();
  rows.forEach((row) => {
    const warId = Number(row.war_id);
    if (!byWar.has(warId)) byWar.set(warId, { warId, A: [], B: [] });
    byWar.get(warId)[row.side].push(Number(row.state_id));
  });
  return [...byWar.values()].map((war) => ({ warId: war.warId, A: expandStates(war.A, membersOf), B: expandStates(war.B, membersOf) }));
}

async function loadContactBattleContext(simulationId, turnNumber, membersOf) {
  const [wars, suspended, battleRows] = await Promise.all([
    listActiveWarSides(simulationId, membersOf),
    listWarsSuspendedForRound(simulationId, turnNumber),
    all(
      `SELECT id, war_id, attacker_side, map_center_cell FROM simulation_battles
       WHERE simulation_id = ? AND status = 'active' AND origin = 'contact' AND map_center_cell IS NOT NULL ORDER BY id ASC;`,
      [simulationId]
    )
  ]);
  const warById = new Map(wars.map((war) => [war.warId, war]));
  const battles = battleRows.map((row) => {
    const war = warById.get(Number(row.war_id));
    if (!war) return null;
    const defenderSide = row.attacker_side === 'A' ? 'B' : 'A';
    return {
      key: `b:${row.id}`,
      id: Number(row.id),
      warId: Number(row.war_id),
      centerCell: Number(row.map_center_cell),
      attackerSide: row.attacker_side,
      attackerStates: war[row.attacker_side],
      defenderStates: war[defenderSide]
    };
  }).filter(Boolean);
  return { battles, wars: wars.filter((war) => !suspended.has(war.warId)) };
}

export { loadContactBattleContext };
