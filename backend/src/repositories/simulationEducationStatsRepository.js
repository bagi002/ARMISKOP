import { all } from '../config/database.js';

function mapEducationTurnRow(row) {
  return {
    turnNumber: Number(row.turn_number),
    stateId: Number(row.state_id),
    upkeep: Number(row.upkeep),
    graduates: Number(row.graduates),
    retirements: Number(row.retirements),
    emigrants: Number(row.emigrants),
    immigrants: Number(row.immigrants),
    bestGraduateLevel: Number(row.best_graduate_level),
    engineers: Number(row.engineers)
  };
}

// Zbir obrazovanja po drzavi i potezu od zadatog poteza (ukljucivo).
async function listEducationTurns(simulationId, fromTurn = 0) {
  const rows = await all(
    'SELECT * FROM simulation_education_turns WHERE simulation_id = ? AND turn_number >= ? ORDER BY turn_number ASC, state_id ASC;',
    [simulationId, fromTurn]
  );
  return rows.map(mapEducationTurnRow);
}

async function listEducationTurnsForTurn(simulationId, turnNumber) {
  const rows = await all(
    'SELECT * FROM simulation_education_turns WHERE simulation_id = ? AND turn_number = ?;',
    [simulationId, turnNumber]
  );
  return rows.map(mapEducationTurnRow);
}

async function listStateLabels(simulationId) {
  const rows = await all('SELECT id, name, color, is_confederation, is_un_entity FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL;', [simulationId]);
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    color: row.color,
    isConfederation: Number(row.is_confederation) === 1,
    isUnEntity: Number(row.is_un_entity) === 1
  }));
}

export { listEducationTurns, listEducationTurnsForTurn, listStateLabels };
