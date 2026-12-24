import { armyCategoryLabelByValue } from './armyWeaponStackModel.js';
import { resolveConclusionEligibility } from '../combat/territoryPolicy.js';

const battleCompletionReasonLabels = {
  attacker_request: 'Zahtjev napadača',
  defender_request: 'Zahtjev odbrane',
  target_territory_taken: 'Zauzeta cijela ciljana teritorija',
  backline_territory_lost: 'Izgubljeno cijelo zaleđe',
  attacker_forces_destroyed: 'Uništene snage napadača',
  defender_forces_destroyed: 'Uništene snage odbrane',
  mutual_destruction: 'Obostrano uništenje snaga',
  attacker_withdrawal: 'Povlačenje snaga napadača',
  defender_withdrawal: 'Povlačenje snaga odbrane',
  peace_agreement: 'Mirovni sporazum',
  foreign_withdrawal: 'Povlačenje treće države iz rata',
  war_completed: 'Završetak rata',
  army_reform: 'Reforma vojske (prelaz na ljudstvo)',
  battle_reform: 'Prelaz na bitke susreta jedinica',
  attacker_broken: 'Napadač pao ispod praga snage',
  defender_broken: 'Branilac pao ispod praga snage'
};

const battleOutcomeLabels = {
  attacker_gain: 'Dobitak napadača',
  defender_gain: 'Dobitak odbrane',
  draw: 'Bez teritorijalne promjene',
  attacker_won: 'Pobjeda napadača',
  defender_won: 'Pobjeda odbrane'
};

function normalizeBattleRow(row) {
  const targetTerritory = Number(row.target_territory);
  const backlineTerritory = Number(row.backline_territory);
  const frontPosition = Number(row.front_position);
  const eligibility = resolveConclusionEligibility({ targetTerritory, frontPosition });

  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    warId: Number(row.war_id),
    name: row.name,
    status: row.status,
    attackerParticipantId: Number(row.attacker_participant_id),
    defenderParticipantId: Number(row.defender_participant_id),
    attackerSide: row.attacker_side,
    defenderSide: row.attacker_side === 'A' ? 'B' : 'A',
    attackerStateId: row.attacker_state_id === null ? null : Number(row.attacker_state_id),
    defenderStateId: row.defender_state_id === null ? null : Number(row.defender_state_id),
    attackerStateName: row.attacker_state_name,
    defenderStateName: row.defender_state_name,
    attackerTerritorialStateName: row.attacker_territorial_state_name ?? row.attacker_state_name,
    defenderTerritorialStateName: row.defender_territorial_state_name ?? row.defender_state_name,
    attackerIsDelegated: (row.attacker_territorial_state_name ?? row.attacker_state_name) !== row.attacker_state_name,
    defenderIsDelegated: (row.defender_territorial_state_name ?? row.defender_state_name) !== row.defender_state_name,
    targetTerritory,
    backlineTerritory,
    frontPosition,
    attackerThreshold: eligibility.attackerThreshold,
    canAttackerConclude: row.status === 'active' && eligibility.canAttackerConclude,
    canDefenderConclude: row.status === 'active' && eligibility.canDefenderConclude,
    roundsPlayed: Number(row.rounds_played),
    createdTurnNumber: Number(row.created_turn_number),
    createdYear: Number(row.created_year),
    createdMonth: Number(row.created_month),
    endTurnNumber: row.end_turn_number === null ? null : Number(row.end_turn_number),
    endYear: row.end_year === null ? null : Number(row.end_year),
    endMonth: row.end_month === null ? null : Number(row.end_month),
    completionReason: row.completion_reason ?? null,
    completionReasonLabel: row.completion_reason
      ? battleCompletionReasonLabels[row.completion_reason] ?? row.completion_reason
      : null,
    outcome: row.outcome ?? null,
    outcomeLabel: row.outcome ? battleOutcomeLabels[row.outcome] ?? row.outcome : null,
    territoryTransfer: Number(row.territory_transfer ?? 0),
    // Bitka susreta (REQ-SW-353, REQ-SW-354): centar na mapi, referentna snaga strana i porazena strana.
    isContact: row.origin === 'contact',
    centerCell: row.map_center_cell === null || row.map_center_cell === undefined ? null : Number(row.map_center_cell),
    referenceStrength: { attacker: Number(row.ref_attacker_points ?? 0), defender: Number(row.ref_defender_points ?? 0) },
    loserRole: row.loser_role ?? null,
    version: Number(row.version),
    createdAt: row.created_at
  };
}

function normalizeEngagementRow(row) {
  return {
    id: Number(row.id),
    battleId: Number(row.battle_id),
    side: row.side,
    warSide: row.war_side ?? null,
    participantId: Number(row.participant_id),
    stateId: row.state_id === null ? null : Number(row.state_id),
    stateName: row.state_name_snapshot,
    armyId: row.army_id === null ? null : Number(row.army_id),
    armyName: row.current_army_name ?? row.army_name_snapshot,
    groupId: row.group_id === null ? null : Number(row.group_id),
    groupName: row.current_group_name ?? row.group_name_snapshot,
    unitType: row.current_unit_type ?? null,
    stateColor: row.state_color ?? null,
    isUnContingent: Number(row.is_un_contingent ?? 0) === 1,
    status: row.status,
    releaseReason: row.release_reason ?? null,
    joinedTurnNumber: Number(row.joined_turn_number),
    releasedTurnNumber: row.released_turn_number === null ? null : Number(row.released_turn_number)
  };
}

function parseJsonColumn(value, fallbackValue) {
  if (typeof value !== 'string' || value.length === 0) {
    return fallbackValue;
  }

  try {
    return JSON.parse(value);
  } catch (_error) {
    return fallbackValue;
  }
}

function normalizeRoundRow(row) {
  return {
    id: Number(row.id),
    battleId: Number(row.battle_id),
    roundNumber: Number(row.round_number),
    resolvedTurnNumber: Number(row.resolved_turn_number),
    resolvedYear: Number(row.resolved_year),
    resolvedMonth: Number(row.resolved_month),
    attacker: {
      airPoints: Number(row.attacker_air_points),
      groundPoints: Number(row.attacker_ground_points),
      airPointsSpent: Number(row.attacker_air_spent),
      groundPointsSpent: Number(row.attacker_ground_spent),
      categoryTotals: parseJsonColumn(row.attacker_category_totals, {})
    },
    defender: {
      airPoints: Number(row.defender_air_points),
      groundPoints: Number(row.defender_ground_points),
      airPointsSpent: Number(row.defender_air_spent),
      groundPointsSpent: Number(row.defender_ground_spent),
      categoryTotals: parseJsonColumn(row.defender_category_totals, {})
    },
    relativeAdvantage: Number(row.relative_advantage),
    frontShift: Number(row.front_shift),
    frontPositionBefore: Number(row.front_position_before),
    frontPositionAfter: Number(row.front_position_after),
    destructionLog: parseJsonColumn(row.destruction_log, []),
    balance: parseJsonColumn(row.balance_snapshot, {}),
    createdAt: row.created_at
  };
}

function normalizeCasualtyRow(row) {
  return {
    id: Number(row.id),
    battleId: Number(row.battle_id),
    roundId: Number(row.round_id),
    resolvedTurnNumber: Number(row.resolved_turn_number),
    side: row.side,
    warSide: row.war_side,
    participantId: Number(row.participant_id),
    stateId: row.state_id === null ? null : Number(row.state_id),
    stateName: row.state_name_snapshot,
    armyId: row.army_id === null ? null : Number(row.army_id),
    armyName: row.army_name_snapshot,
    groupId: row.group_id === null ? null : Number(row.group_id),
    groupName: row.group_name_snapshot,
    isUnContingent: Number(row.is_un_contingent ?? 0) === 1,
    stackId: row.stack_id === null ? null : Number(row.stack_id),
    weaponName: row.weapon_name,
    category: row.category,
    categoryLabel: armyCategoryLabelByValue[row.category] ?? row.category,
    lostQuantity: Number(row.lost_quantity),
    unitHealth: Number(row.unit_health),
    unitPoints: Number(row.unit_points),
    pointsLost: Number(row.points_lost),
    domain: row.domain,
    destructionOrder: Number(row.destruction_order)
  };
}

export {
  battleCompletionReasonLabels,
  battleOutcomeLabels,
  normalizeBattleRow,
  normalizeCasualtyRow,
  normalizeEngagementRow,
  normalizeRoundRow
};
