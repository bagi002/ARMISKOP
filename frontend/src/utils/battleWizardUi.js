import { summarizeSelection, validateSelection } from './battleForceSelectionUi.js';
import { resolveParticipantById, resolveSideForcesForParticipant } from './battleParticipantUi.js';
import {
  requiresTerritorialActor,
  resolveOpposingStateIds,
  resolveTerritorialOptions,
  resolveTerritorialStateId
} from './battleTerritorialActorUi.js';

const battleWizardSteps = [
  { key: 'basics', title: 'Osnovno', hint: 'Naziv i vodeci akteri' },
  { key: 'territory', title: 'Teritorija', hint: 'Cilj, zaledje i skala fronta' },
  { key: 'forces', title: 'Snage', hint: 'Jedinice obe strane' },
  { key: 'review', title: 'Pregled', hint: 'Potvrda pre slanja' }
];

function createEmptyBattleDraft() {
  return {
    name: '',
    attackerParticipantId: '',
    defenderParticipantId: '',
    attackerTerritorialStateId: '',
    defenderTerritorialStateId: '',
    targetTerritory: '',
    backlineTerritory: '',
    attackerGroupIds: [],
    defenderGroupIds: []
  };
}

function resolveLeadingCandidates(sides) {
  return {
    A: sides.A.participants.filter((participant) => participant.status === 'active'),
    B: sides.B.participants.filter((participant) => participant.status === 'active')
  };
}

function validateBasicsStep(draft, sides) {
  if (!draft.name.trim()) {
    return 'Naziv bitke je obavezan.';
  }

  if (!draft.attackerParticipantId || !draft.defenderParticipantId) {
    return 'Izaberi vodeceg napadaca i ciljanu odbrambenu drzavu.';
  }

  const attacker = resolveParticipantById(sides, draft.attackerParticipantId);
  const defender = resolveParticipantById(sides, draft.defenderParticipantId);

  if (!attacker || !defender) {
    return 'Izabrani akteri vise nisu aktivni ucesnici rata.';
  }

  if (attacker.side === defender.side) {
    return 'Vodeci akteri moraju biti na suprotnim stranama rata.';
  }

  return validateTerritorialActors(draft, sides);
}

function validateTerritorialActors(draft, sides) {
  for (const [role, label] of [
    ['attacker', 'napadaca'],
    ['defender', 'odbrane']
  ]) {
    const participantId = role === 'attacker' ? draft.attackerParticipantId : draft.defenderParticipantId;

    if (!requiresTerritorialActor(sides, participantId)) {
      continue;
    }

    const participant = resolveParticipantById(sides, participantId);
    const selectedId = resolveTerritorialStateId(sides, draft, role);

    if (!selectedId) {
      return `Za konfederaciju ${participant.stateName} izaberi clanicu koja nosi teritoriju ${label}.`;
    }

    const enemyStateIds = resolveOpposingStateIds(sides, participant.side);

    if (enemyStateIds.has(selectedId)) {
      return `Clanica koja ratuje protiv konfederacije ${participant.stateName} ne moze nositi njenu teritoriju.`;
    }
  }

  const attackerStateId = resolveTerritorialStateId(sides, draft, 'attacker');
  const defenderStateId = resolveTerritorialStateId(sides, draft, 'defender');

  if (attackerStateId && defenderStateId && attackerStateId === defenderStateId) {
    return 'Teritorijalni nosilac napada i odbrane ne moze biti ista drzava.';
  }

  return '';
}

function validateTerritoryStep(draft, availabilityByStateId, sides) {
  const targetTerritory = Number(draft.targetTerritory);
  const backlineTerritory = Number(draft.backlineTerritory);

  if (!Number.isInteger(targetTerritory) || targetTerritory <= 0) {
    return 'Ciljana teritorija mora biti pozitivan ceo broj.';
  }

  if (!Number.isInteger(backlineTerritory) || backlineTerritory <= 0) {
    return 'Zaledje mora biti pozitivan ceo broj.';
  }

  if (targetTerritory > backlineTerritory) {
    return 'Ciljana teritorija ne sme biti veca od zaledja napadaca.';
  }

  const attackerAvailability = availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'attacker'));
  const defenderAvailability = availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'defender'));

  if (attackerAvailability && backlineTerritory > attackerAvailability.available) {
    return `Zaledje prevazilazi raspolozivih ${attackerAvailability.available} km2 drzave ${attackerAvailability.name}.`;
  }

  if (defenderAvailability && targetTerritory > defenderAvailability.available) {
    return `Cilj prevazilazi raspolozivih ${defenderAvailability.available} km2 drzave ${defenderAvailability.name}.`;
  }

  return '';
}

function validateForcesStep(draft, sides, forces) {
  const attackerForces = resolveSideForcesForParticipant(sides, forces, draft.attackerParticipantId);
  const defenderForces = resolveSideForcesForParticipant(sides, forces, draft.defenderParticipantId);
  const attackerError = validateSelection(summarizeSelection(draft.attackerGroupIds, attackerForces));

  if (attackerError) {
    return `Napadacka strana: ${attackerError}`;
  }

  const defenderError = validateSelection(summarizeSelection(draft.defenderGroupIds, defenderForces));

  if (defenderError) {
    return `Odbrambena strana: ${defenderError}`;
  }

  return '';
}

function validateBattleStep(stepNumber, draft, context) {
  if (stepNumber === 1) {
    return validateBasicsStep(draft, context.sides);
  }

  if (stepNumber === 2) {
    return validateTerritoryStep(draft, context.availabilityByStateId, context.sides);
  }

  if (stepNumber === 3) {
    return validateForcesStep(draft, context.sides, context.forces);
  }

  return '';
}

const conflictStepByCode = {
  battle_cooldown_active: 1,
  leading_actor_not_participant: 1,
  leading_actor_not_active: 1,
  leading_actor_not_state: 1,
  territorial_actor_required: 1,
  territorial_actor_not_member: 1,
  territorial_actor_is_enemy: 1,
  territorial_actor_not_state: 1,
  territorial_actors_equal: 1,
  confederation_without_members: 1,
  leading_actors_same_side: 1,
  leading_actors_equal: 1,
  target_exceeds_backline: 2,
  target_territory_unavailable: 2,
  backline_territory_unavailable: 2,
  state_not_found: 2,
  group_not_on_side: 3,
  overlapping_group_selection: 3,
  no_units_selected: 3,
  empty_units_selected: 3,
  unit_already_engaged: 3,
  missing_ground_component: 3
};

function resolveConflictStep(code) {
  return conflictStepByCode[code] ?? null;
}

export {
  battleWizardSteps,
  createEmptyBattleDraft,
  requiresTerritorialActor,
  resolveConflictStep,
  resolveLeadingCandidates,
  resolveParticipantById,
  resolveSideForcesForParticipant,
  resolveTerritorialOptions,
  resolveTerritorialStateId,
  validateBattleStep
};
