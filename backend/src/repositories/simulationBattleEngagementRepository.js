import { expandGroupSelections, summarizeSelectionStrength } from '../models/battleEngagementModel.js';
import { conflictError, validationError } from '../services/warErrors.js';
import {
  insertEngagements,
  listArmyRowsForParticipants,
  listGroupRowsForArmies,
  listLockedGroupIds,
  listStackRowsForGroups
} from './simulationBattleEngagementQueries.js';

function ensureSelectionBelongsToSide(selectedGroupIds, groupRowById, sideLabel) {
  for (const groupId of selectedGroupIds) {
    if (!groupRowById.has(groupId)) {
      throw validationError(
        `${sideLabel}: izabrana jedinica ne pripada vojskama aktivnih ucesnika te strane ni UN vojskama.`,
        'group_not_on_side'
      );
    }
  }
}

function resolveUnitGroupIds(selectedGroupIds, groupRows, sideLabel) {
  const expansion = expandGroupSelections(selectedGroupIds, groupRows);

  if (expansion.error === 'overlapping_selection') {
    throw validationError(
      `${sideLabel}: izabrani su i nadredjena grupa i njen potomak, izaberi samo jedno.`,
      'overlapping_group_selection'
    );
  }

  if (expansion.unitGroupIds.length === 0) {
    throw validationError(`${sideLabel} mora angazovati najmanje jednu jedinicu sa naoruzanjem.`, 'no_units_selected');
  }

  return expansion.unitGroupIds;
}

async function ensureUnitsUnlocked(unitGroupIds, groupRowById, sideLabel) {
  const lockedGroupIds = await listLockedGroupIds(unitGroupIds);

  if (lockedGroupIds.size === 0) {
    return;
  }

  const [lockedGroupId] = [...lockedGroupIds];
  throw conflictError(
    `${sideLabel}: jedinica "${groupRowById.get(lockedGroupId)?.name ?? lockedGroupId}" je vec angazovana u aktivnoj bitci.`,
    'unit_already_engaged'
  );
}

function groupStackRowsByGroupId(stackRows) {
  const stacksByGroupId = new Map();

  for (const stackRow of stackRows) {
    const groupId = Number(stackRow.group_id);

    if (!stacksByGroupId.has(groupId)) {
      stacksByGroupId.set(groupId, []);
    }

    stacksByGroupId.get(groupId).push(stackRow);
  }

  return stacksByGroupId;
}

function resolveEngagementOwner(armyRow, participantByStateId, unContingent) {
  const armyStateId = Number(armyRow.state_id);

  if (unContingent && armyStateId === unContingent.stateId) {
    return {
      participantId: Number(unContingent.supportParticipant.id),
      stateId: unContingent.stateId,
      stateName: unContingent.stateName,
      isUnContingent: true
    };
  }

  const participantRow = participantByStateId.get(armyStateId);

  return {
    participantId: Number(participantRow.id),
    stateId: Number(participantRow.state_id),
    stateName: participantRow.state_name_snapshot,
    isUnContingent: false
  };
}

function buildEngagements({ unitGroupIds, stacksByGroupId, groupRowById, armyRowById, participantByStateId, unContingent }) {
  return unitGroupIds
    .filter((groupId) => (stacksByGroupId.get(groupId) ?? []).length > 0)
    .map((groupId) => {
      const groupRow = groupRowById.get(groupId);
      const armyRow = armyRowById.get(Number(groupRow.army_id));

      return {
        ...resolveEngagementOwner(armyRow, participantByStateId, unContingent),
        armyId: Number(armyRow.id),
        armyName: armyRow.name,
        groupId,
        groupName: groupRow.name,
        stacks: stacksByGroupId.get(groupId) ?? []
      };
    });
}

// unContingent ({ stateId, stateName, supportParticipant }) dodaje UN vojske kao pomocne snage te strane.
async function resolveSideEngagementPlan({ simulationId, sideLabel, participantRows, selectedGroupIds, unContingent = null }) {
  const stateIds = participantRows.map((participant) => Number(participant.state_id)).filter((stateId) => stateId > 0);

  if (unContingent) {
    stateIds.push(unContingent.stateId);
  }

  const armyRows = await listArmyRowsForParticipants(simulationId, stateIds);
  const armyRowById = new Map(armyRows.map((armyRow) => [Number(armyRow.id), armyRow]));
  const groupRows = await listGroupRowsForArmies(
    simulationId,
    armyRows.map((armyRow) => Number(armyRow.id))
  );
  const groupRowById = new Map(groupRows.map((groupRow) => [Number(groupRow.id), groupRow]));

  ensureSelectionBelongsToSide(selectedGroupIds, groupRowById, sideLabel);

  const unitGroupIds = resolveUnitGroupIds(selectedGroupIds, groupRows, sideLabel);
  await ensureUnitsUnlocked(unitGroupIds, groupRowById, sideLabel);

  const stackRows = await listStackRowsForGroups(simulationId, unitGroupIds);
  const strength = summarizeSelectionStrength(stackRows);

  if (strength.totalQuantity === 0) {
    throw validationError(`${sideLabel} mora angazovati najmanje jednu nepraznu jedinicu.`, 'empty_units_selected');
  }

  return {
    engagements: buildEngagements({
      unitGroupIds,
      stacksByGroupId: groupStackRowsByGroupId(stackRows),
      groupRowById,
      armyRowById,
      participantByStateId: new Map(participantRows.map((participant) => [Number(participant.state_id), participant])),
      unContingent
    }),
    strength
  };
}

export { insertEngagements, listLockedGroupIds, resolveSideEngagementPlan };
