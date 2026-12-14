import { all } from '../config/database.js';
import { resolveTerritorialDefeat } from '../combat/warLifecyclePolicy.js';
import { countCellsByState } from '../models/simulationMapModel.js';
import { settleSecessionDefeat } from './simulationWarPeaceRepository.js';
import { completeWar } from './simulationBattleSettlementRepository.js';
import { findSimulationMap } from './simulationMapRepository.js';

// Aktivni ucesnici po ratu i strani; konfederacija se racuna preko svojih clanica.
async function loadActiveWarSides(simulationId) {
  const rows = await all(
    `
      SELECT p.war_id, p.side, p.state_id, m.member_state_id
      FROM simulation_war_participants p
      INNER JOIN simulation_wars w ON w.id = p.war_id
      LEFT JOIN simulation_confederation_members m ON m.confederation_state_id = p.state_id
      WHERE w.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IS NOT NULL
      ORDER BY p.war_id ASC;
    `,
    [simulationId]
  );
  const wars = new Map();
  rows.forEach((row) => {
    const warId = Number(row.war_id);
    if (!wars.has(warId)) wars.set(warId, { A: new Set(), B: new Set() });
    const side = wars.get(warId)[row.side];
    side.add(Number(row.state_id));
    if (row.member_state_id !== null) side.add(Number(row.member_state_id));
  });
  return wars;
}

function sumHeldCells(stateIds, counts) {
  return [...stateIds].reduce((sum, stateId) => sum + (counts.get(stateId) ?? 0), 0);
}

// Zavrsava aktivne ratove u kojima je jedna strana ostala bez teritorije (REQ-SW-218);
// zauzeto postaje zvanicno kroz finalizaciju promena mape u completeWar.
async function resolveTerritorialDefeats(simulationId, simulation) {
  const map = await findSimulationMap(simulationId);
  if (!map) return [];
  const wars = await loadActiveWarSides(simulationId);
  const ended = [];

  for (const [warId, sides] of wars) {
    const counts = countCellsByState((await findSimulationMap(simulationId)).holders);
    const defeat = resolveTerritorialDefeat({
      sideAHeldCells: sumHeldCells(sides.A, counts),
      sideBHeldCells: sumHeldCells(sides.B, counts)
    });
    if (!defeat.completionReason) continue;
    const settlement = await settleSecessionDefeat(simulationId, warId, defeat.victoriousSide, simulation);
    if (settlement && !settlement.endedWar) continue;
    if (!settlement) await completeWar(warId, { completionReason: defeat.completionReason, simulation, exitReason: 'territory_lost' });
    ended.push({ warId, ...defeat });
  }
  return ended;
}

export { resolveTerritorialDefeats };
