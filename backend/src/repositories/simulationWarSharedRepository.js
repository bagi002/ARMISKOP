import { all } from '../config/database.js';
import {
  countActiveWeaponsForStates,
  listBattleEngagementRows,
  listEngagedStacks
} from './simulationBattleEngagedStacks.js';

async function findSimulationTimeline(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id, name, start_year, current_year, current_month, turn_number
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    return null;
  }

  return {
    id: Number(simulationRow.id),
    name: simulationRow.name,
    currentYear: Number(simulationRow.current_year ?? simulationRow.start_year),
    currentMonth: Number(simulationRow.current_month ?? 1),
    turnNumber: Math.max(0, Number(simulationRow.turn_number) || 0)
  };
}

async function findWarRow(simulationId, warId) {
  const [warRow] = await all('SELECT * FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [simulationId, warId]);

  return warRow ?? null;
}

async function listWarParticipantRows(warId) {
  // Boja drzave ide uz ucesnika za prikaz strana u bojama (REQ-SW-590).
  return all(`SELECT p.*, s.color AS state_color FROM simulation_war_participants p
    LEFT JOIN simulation_states s ON s.id = p.state_id
    WHERE p.war_id = ? ORDER BY p.side ASC, p.id ASC;`, [warId]);
}

async function findBattleRow(simulationId, battleId) {
  const [battleRow] = await all('SELECT * FROM simulation_battles WHERE simulation_id = ? AND id = ?;', [
    simulationId,
    battleId
  ]);

  return battleRow ?? null;
}

async function listBattleRows(warId) {
  return all('SELECT * FROM simulation_battles WHERE war_id = ? ORDER BY id DESC;', [warId]);
}

async function resolveTerritoryReservationsByState(simulationId, excludedBattleId = null) {
  const rows = await all(
    `
      SELECT attacker_state_id, defender_state_id, target_territory, backline_territory
      FROM simulation_battles
      WHERE simulation_id = ? AND status = 'active' AND id <> COALESCE(?, -1);
    `,
    [simulationId, excludedBattleId]
  );
  const reservationsByStateId = new Map();

  const addReservation = (stateId, amount) => {
    if (stateId === null || stateId === undefined) {
      return;
    }

    const key = Number(stateId);
    reservationsByStateId.set(key, (reservationsByStateId.get(key) ?? 0) + Number(amount));
  };

  for (const row of rows) {
    addReservation(row.attacker_state_id, row.backline_territory);
    addReservation(row.defender_state_id, row.target_territory);
  }

  return reservationsByStateId;
}

async function listSimulationStateRows(simulationId) {
  return all(
    `
      SELECT id, name, territories, is_confederation
      FROM simulation_states
      WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL
      ORDER BY name COLLATE NOCASE ASC, id ASC;
    `,
    [simulationId]
  );
}

export {
  countActiveWeaponsForStates,
  findBattleRow,
  findSimulationTimeline,
  findWarRow,
  listBattleEngagementRows,
  listBattleRows,
  listEngagedStacks,
  listSimulationStateRows,
  listWarParticipantRows,
  resolveTerritoryReservationsByState
};
