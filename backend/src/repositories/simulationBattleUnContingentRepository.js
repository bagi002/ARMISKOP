import { all } from '../config/database.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { findActiveUnWarMandate } from './simulationUnWarMandateRepository.js';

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

async function loadUnContingentContext(simulationId, warId) {
  const unEntity = await findUnEntityState(simulationId);
  const mandate = unEntity ? await findActiveUnWarMandate(simulationId, warId) : null;
  return { unEntity, mandateSide: mandate?.side ?? null };
}

async function ensureNoUnUnitsSelected(simulationId, unStateId, selectedGroupIds, sideLabel) {
  const groupIds = (selectedGroupIds ?? []).map(Number).filter((groupId) => Number.isInteger(groupId) && groupId > 0);

  if (groupIds.length === 0) {
    return;
  }

  const [unGroupRow] = await all(
    `
      SELECT g.id
      FROM simulation_army_groups g
      INNER JOIN simulation_armies a ON a.id = g.army_id
      WHERE g.simulation_id = ? AND a.state_id = ? AND g.id IN (${groupIds.map(() => '?').join(', ')})
      LIMIT 1;
    `,
    [simulationId, unStateId, ...groupIds]
  );

  if (unGroupRow) {
    throw validationError(
      `${sideLabel}: UN jedinice mogu ucestvovati samo na strani rata za koju postoji vazeca rezolucija o mandatu UN vojske.`,
      'un_mandate_missing'
    );
  }
}

// UN kontingent je dozvoljen samo strani rata za koju vazi mandat UN rezolucije.
async function resolveSideUnContingent({ simulationId, context, warSide, supportParticipant, selectedGroupIds, sideLabel }) {
  if (!context.unEntity || !supportParticipant) {
    return null;
  }

  if (context.mandateSide === warSide) {
    return { ...context.unEntity, supportParticipant };
  }

  await ensureNoUnUnitsSelected(simulationId, context.unEntity.stateId, selectedGroupIds, sideLabel);
  return null;
}

export {
  ensureSingleUnContingentSide,
  ensureUnContingentMatchesBattleSide,
  findUnContingentSide,
  findUnEntityState,
  loadUnContingentContext,
  resolveSideUnContingent
};
