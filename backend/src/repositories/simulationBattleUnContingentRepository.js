import { all } from '../config/database.js';
import { conflictError, validationError } from '../services/warErrors.js';

async function findUnEntityState(simulationId) {
  const [stateRow] = await all(
    `
      SELECT id, name
      FROM simulation_states
      WHERE simulation_id = ? AND is_un_entity = 1
      LIMIT 1;
    `,
    [simulationId]
  );

  return stateRow ? { stateId: Number(stateRow.id), stateName: stateRow.name } : null;
}

async function findUnContingentSide(battleId) {
  const [row] = await all(
    `
      SELECT side
      FROM simulation_battle_engagements
      WHERE battle_id = ? AND is_un_contingent = 1
      ORDER BY id ASC
      LIMIT 1;
    `,
    [battleId]
  );

  return row?.side ?? null;
}

function countUnContingentEngagements(engagements) {
  return engagements.filter((engagement) => engagement.isUnContingent).length;
}

// UN nije politicki ucesnik rata, ali u jednoj bitci svoje jedinice salje samo jednoj strani.
function ensureSingleUnContingentSide({ attackerEngagements, defenderEngagements }) {
  if (countUnContingentEngagements(attackerEngagements) > 0 && countUnContingentEngagements(defenderEngagements) > 0) {
    throw validationError(
      'UN jedinice u jednoj bitci mogu podrzati samo jednu stranu.',
      'un_contingent_both_sides'
    );
  }
}

async function ensureUnContingentMatchesBattleSide(battleId, side, engagements) {
  if (countUnContingentEngagements(engagements) === 0) {
    return;
  }

  const existingSide = await findUnContingentSide(battleId);

  if (existingSide && existingSide !== side) {
    throw conflictError(
      'UN jedinice u ovoj bitci vec podrzavaju suprotnu stranu, pa ne mogu pojacati ovu stranu.',
      'un_contingent_opposite_side'
    );
  }
}

export { ensureSingleUnContingentSide, ensureUnContingentMatchesBattleSide, findUnContingentSide, findUnEntityState };
