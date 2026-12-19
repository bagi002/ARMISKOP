import { all, run } from '../../config/database.js';
import { EXPIRY_SPLIT_PERCENT } from '../../../../shared/confederation/index.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { listMovementCities, loadMovementMap, resolveArmyBaseCell } from '../movement/unitPositionRepository.js';
import { applySecessionUnitSplits, listFederalUnitsOnRepublic } from './secessionUnitSplitRepository.js';
import { INDEPENDENCE_STATUS } from '../../../../shared/confederation/index.js';

// Po isteku prolaza nezavisnosti (REQ-SW-1120): 60% snage (50% + 10 p.p., Issue #322) jedinica ide republici, ostatak se
// prinudno povlaci na svoju / federalnu teritoriju.
async function listFederalStateIds(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT member_state_id FROM simulation_confederation_members
     WHERE simulation_id = ? AND confederation_state_id = ?;`,
    [simulationId, confederationStateId]
  );
  return [Number(confederationStateId), ...rows.map((row) => Number(row.member_state_id))];
}

async function resolveHomeCell(simulationId, unit, federalStateIds, holderByCell) {
  const cities = await listMovementCities(simulationId);
  const ownStates = federalStateIds.includes(unit.stateId)
    ? federalStateIds.filter((id) => id !== undefined)
    : [unit.stateId];
  const army = { state_id: unit.stateId, base_city_id: null };
  return resolveArmyBaseCell(army, cities, ownStates, holderByCell);
}

async function forceWithdrawRemaining(simulationId, unit, homeCell) {
  if (homeCell === null) {
    await run(
      'UPDATE simulation_army_groups SET map_cell = NULL, map_order = NULL, move_progress = 0 WHERE id = ?;',
      [unit.groupId]
    );
    return { groupId: unit.groupId, withdrawnTo: null };
  }
  await run(
    'UPDATE simulation_army_groups SET map_cell = ?, map_order = NULL, move_progress = 0 WHERE id = ?;',
    [homeCell, unit.groupId]
  );
  return { groupId: unit.groupId, withdrawnTo: homeCell };
}

async function applySecessionPassageExpiry(simulationId, treaty) {
  const terms = treaty.terms ?? {};
  if (!terms.secessionWithdrawal) return null;
  const republicStateId = Number(terms.republicStateId);
  const confederationStateId = Number(terms.confederationStateId);
  if (!republicStateId || !confederationStateId) return null;

  const [republic] = await all(
    'SELECT id, name FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, republicStateId]
  );
  if (!republic) return null;

  const federalStateIds = await listFederalStateIds(simulationId, confederationStateId);
  const before = await listFederalUnitsOnRepublic(simulationId, { federalStateIds, republicStateId });
  const split = await applySecessionUnitSplits(simulationId, {
    federalStateIds,
    republicStateId,
    republicName: republic.name,
    splitPercent: EXPIRY_SPLIT_PERCENT,
    targetArmyId: terms.targetArmyId ?? null
  });

  const context = await loadMovementMap(simulationId);
  const remaining = await listFederalUnitsOnRepublic(simulationId, { federalStateIds, republicStateId });
  const withdrawals = [];
  for (const unit of remaining) {
    const homeCell = context
      ? await resolveHomeCell(simulationId, unit, federalStateIds.filter((id) => id !== republicStateId), context.holderByCell)
      : null;
    withdrawals.push(await forceWithdrawRemaining(simulationId, unit, homeCell));
  }

  if (terms.crisisId) {
    await run(
      `UPDATE simulation_independence_crises SET status = ? WHERE id = ? AND simulation_id = ?;`,
      [INDEPENDENCE_STATUS.RESOLVED, Number(terms.crisisId), simulationId]
    );
  }

  // map unused but confirms map exists for holder checks
  await findSimulationMap(simulationId);

  return {
    crisisId: terms.crisisId ?? null,
    unitsBefore: before.length,
    splitCount: split.splitCount,
    withdrawn: withdrawals.length,
    targetArmyId: split.targetArmyId ?? null
  };
}

// KF nestaje dok prolaz jos traje: povlacenje i podjela na isteku vaze za nasljednicu (REQ-SW-947).
async function retargetSecessionPassages(simulationId, fromStateId, toStateId) {
  await run(
    `UPDATE simulation_treaties SET terms_json = json_set(terms_json, '$.confederationStateId', ?)
     WHERE simulation_id = ? AND status = 'active' AND kind = 'passage'
       AND json_extract(terms_json, '$.confederationStateId') = ?;`,
    [toStateId, simulationId, fromStateId]
  );
}

export { applySecessionPassageExpiry, retargetSecessionPassages };
