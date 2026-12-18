import { all } from '../config/database.js';
import { buildFrontEvents } from '../chronicle/chronicleFrontReports.js';
import {
  listTurnCasualties,
  listTurnRounds,
  listWarBattles,
  listWarCasualtyTotals,
  listWarRows
} from './simulationChronicleFrontRepository.js';
import { listWarDiplomacyEvents } from './simulationChronicleWarDiplomacyRepository.js';
import { listSecessionTalksChronicleEvents } from './simulationChronicleSecessionTalksRepository.js';
import { listTreatyChronicleEvents } from './simulationChronicleTreatyRepository.js';

// Dogadjaji ratova i bitaka za hroniku (REQ-SW-238). fromTurn ukljucuje i dogadjaje izmedju poteza
// (objava rata i mir upisuju broj poteza u kome su se desili); kljuc dogadjaja sprecava ponavljanje.
async function listBattleEndEvents(simulationId, fromTurn) {
  const rows = await all(
    `SELECT id, war_id, name, attacker_state_id, defender_state_id, attacker_state_name, defender_state_name,
       outcome, territory_transfer, completion_reason
     FROM simulation_battles WHERE simulation_id = ? AND status = 'completed' AND end_turn_number >= ?;`,
    [simulationId, fromTurn]
  );
  return rows.map((row) => {
    const transfer = Number(row.territory_transfer ?? 0);
    // Povlacenje trece drzave (Issue #409) zatvara bitku bez mira, ali takodje bez ishoda na bojistu.
    const withdrawal = row.completion_reason === 'foreign_withdrawal';
    const settled = withdrawal || row.completion_reason === 'war_completed' || row.completion_reason === 'peace_agreement';
    return {
      key: `battle_end:${row.id}`,
      type: 'battle_end',
      category: 'war',
      importance: settled ? 20 : 50 + (transfer > 0 ? 15 : 0) + Math.min(15, transfer),
      payload: {
        battleId: Number(row.id),
        warId: Number(row.war_id),
        battleName: row.name,
        attacker: { id: row.attacker_state_id, name: row.attacker_state_name },
        defender: { id: row.defender_state_id, name: row.defender_state_name },
        outcome: row.outcome ?? 'stalemate',
        territory: transfer,
        settled,
        withdrawal
      }
    };
  });
}

async function listFrontEvents(simulationId, turnNumber) {
  const rounds = await listTurnRounds(simulationId, turnNumber);
  if (!rounds.length) return [];
  const warIds = [...new Set(rounds.map((row) => Number(row.war_id)))];
  return buildFrontEvents({
    rounds,
    casualties: await listTurnCasualties(simulationId, turnNumber),
    wars: await listWarRows(warIds),
    battles: await listWarBattles(warIds),
    warCasualties: await listWarCasualtyTotals(warIds)
  }, turnNumber);
}

async function listWarStartEvents(simulationId, fromTurn) {
  const rows = await all(
    'SELECT id, name, side_a_name, side_b_name FROM simulation_wars WHERE simulation_id = ? AND start_turn_number >= ?;',
    [simulationId, fromTurn]
  );
  return rows.map((row) => ({
    key: `war_start:${row.id}`,
    type: 'war_start',
    category: 'war',
    importance: 75,
    payload: { warId: Number(row.id), warName: row.name, sideA: row.side_a_name, sideB: row.side_b_name }
  }));
}

// Rat zavrsen mirom objavljuje dogadjaj mirovnog sporazuma, pa se ovde preskace.
async function listWarEndEvents(simulationId, fromTurn) {
  const rows = await all(
    `SELECT id, name, side_a_name, side_b_name, completion_reason FROM simulation_wars
     WHERE simulation_id = ? AND status = 'completed' AND end_turn_number >= ? AND COALESCE(completion_reason, '') <> 'peace';`,
    [simulationId, fromTurn]
  );
  return rows.map((row) => ({
    key: `war_end:${row.id}`,
    type: 'war_end',
    category: 'war',
    importance: 85,
    payload: {
      warId: Number(row.id),
      warName: row.name,
      sideA: row.side_a_name,
      sideB: row.side_b_name,
      reason: row.completion_reason ?? 'completed'
    }
  }));
}

async function listWarChronicleEvents(simulationId, turnNumber) {
  const fromTurn = Math.max(0, turnNumber - 1);
  return [
    ...(await listBattleEndEvents(simulationId, fromTurn)),
    ...(await listFrontEvents(simulationId, turnNumber)),
    ...(await listWarStartEvents(simulationId, fromTurn)),
    ...(await listWarEndEvents(simulationId, fromTurn)),
    ...(await listWarDiplomacyEvents(simulationId, turnNumber)),
    ...(await listTreatyChronicleEvents(simulationId, turnNumber)),
    ...(await listSecessionTalksChronicleEvents(simulationId, turnNumber))
  ];
}

export { listWarChronicleEvents };
