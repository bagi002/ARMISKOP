import { summarizeSelection, validateSelection } from './battleForceSelectionUi.js';
import { resolveAttackerForces, resolveParticipantById, resolveSideForcesForParticipant } from './battleParticipantUi.js';
import { resolveConflictStep } from './battleWizardConflictUi.js';
import { validateMapPlacement } from './battleMapPlacementUi.js';
import {
  requiresTerritorialActor,
  resolveOpposingStateIds,
  resolveTerritorialOptions,
  resolveTerritorialStateId
} from './battleTerritorialActorUi.js';

const battleWizardSteps = [
  { key: 'basics', title: 'Osnovno', hint: 'Naziv i vodeći akteri' },
  { key: 'territory', title: 'Teritorija', hint: 'Cilj, zaleđe i skala fronta' },
  { key: 'forces', title: 'Snage', hint: 'Jedinice obje strane' },
  { key: 'review', title: 'Pregled', hint: 'Potvrda prije slanja' }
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
    defenderGroupIds: [],
    mapPlacement: null,
    frontWidth: null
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
    return 'Izaberi vodećeg napadača i ciljanu odbrambenu državu.';
  }

  const attacker = resolveParticipantById(sides, draft.attackerParticipantId);
  const defender = resolveParticipantById(sides, draft.defenderParticipantId);

  if (!attacker || !defender) {
    return 'Izabrani akteri više nisu aktivni učesnici rata.';
  }

  if (attacker.side === defender.side) {
    return 'Vodeći akteri moraju biti na suprotnim stranama rata.';
  }

  return validateTerritorialActors(draft, sides);
}

function validateTerritorialActors(draft, sides) {
  for (const [role, label] of [
    ['attacker', 'napadača'],
    ['defender', 'odbrane']
  ]) {
    const participantId = role === 'attacker' ? draft.attackerParticipantId : draft.defenderParticipantId;

    if (!requiresTerritorialActor(sides, participantId)) {
      continue;
    }

    const participant = resolveParticipantById(sides, participantId);
    const selectedId = resolveTerritorialStateId(sides, draft, role);

    if (!selectedId) {
      return `Za konfederaciju ${participant.stateName} izaberi članicu koja nosi teritoriju ${label}.`;
    }

    const enemyStateIds = resolveOpposingStateIds(sides, participant.side);

    if (enemyStateIds.has(selectedId)) {
      return `Članica koja ratuje protiv konfederacije ${participant.stateName} ne može nositi njenu teritoriju.`;
    }
  }

  const attackerStateId = resolveTerritorialStateId(sides, draft, 'attacker');
  const defenderStateId = resolveTerritorialStateId(sides, draft, 'defender');

  if (attackerStateId && defenderStateId && attackerStateId === defenderStateId) {
    return 'Teritorijalni nosilac napada i odbrane ne može biti ista država.';
  }

  return '';
}

function validateTerritoryStep(draft, availabilityByStateId, sides) {
  const targetTerritory = Number(draft.targetTerritory);
  const backlineTerritory = Number(draft.backlineTerritory);

  if (!Number.isInteger(targetTerritory) || targetTerritory <= 0) {
    return 'Ciljana teritorija mora biti pozitivan cio broj.';
  }

  if (!Number.isInteger(backlineTerritory) || backlineTerritory <= 0) {
    return 'Zaleđe mora biti pozitivan cio broj.';
  }

  if (targetTerritory > backlineTerritory) {
    return 'Ciljana teritorija ne smije biti veća od zaleđa napadača.';
  }

  const attackerAvailability = availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'attacker'));
  const defenderAvailability = availabilityByStateId.get(resolveTerritorialStateId(sides, draft, 'defender'));

  if (attackerAvailability && backlineTerritory > attackerAvailability.available) {
    return `Zaleđe prevazilazi raspoloživih ${attackerAvailability.available} km² države ${attackerAvailability.name}.`;
  }

  if (defenderAvailability && targetTerritory > defenderAvailability.available) {
    return `Cilj prevazilazi raspoloživih ${defenderAvailability.available} km² države ${defenderAvailability.name}.`;
  }

  return '';
}

function validateMapStep(map) {
  if (!map) return '';
  if (map.status === 'loading') return 'Mapa simulacije se još učitava.';
  return map.status === 'ready' ? validateMapPlacement(map.preview) : '';
}

function validateForcesStep(draft, sides, forces) {
  const attackerForces = resolveAttackerForces(sides, forces, draft.attackerParticipantId);
  const defenderForces = resolveSideForcesForParticipant(sides, forces, draft.defenderParticipantId);
  const attackerSummary = summarizeSelection(draft.attackerGroupIds, attackerForces);
  const defenderSummary = summarizeSelection(draft.defenderGroupIds, defenderForces);
  const attackerError = validateSelection(attackerSummary);

  if (attackerError) {
    return `Napadačka strana: ${attackerError}`;
  }

  const defenderError = validateSelection(defenderSummary);

  if (defenderError) {
    return `Odbrambena strana: ${defenderError}`;
  }

  const unForces = forces.filter((force) => force.isUnContingent);
  const hasUnmandatedUnUnits = [[draft.attackerGroupIds, attackerForces], [draft.defenderGroupIds, defenderForces]].some(
    ([groupIds, sideForces]) =>
      !sideForces.some((force) => force.isUnContingent) && summarizeSelection(groupIds, unForces).unitCount > 0
  );

  if (hasUnmandatedUnUnits) {
    return 'UN jedinice mogu učestvovati samo na strani rata za koju postoji važeći mandat UN rezolucije, a uz odbrambeni mandat samo u odbrani.';
  }

  if (attackerSummary.unUnitCount > 0 && defenderSummary.unUnitCount > 0) {
    return 'UN jedinice u jednoj bitci mogu podržati samo jednu stranu.';
  }

  return '';
}

function validateBattleStep(stepNumber, draft, context) {
  if (stepNumber === 1) {
    return validateBasicsStep(draft, context.sides);
  }

  if (stepNumber === 2) {
    return validateTerritoryStep(draft, context.availabilityByStateId, context.sides) || validateMapStep(context.map);
  }

  if (stepNumber === 3) {
    return validateForcesStep(draft, context.sides, context.forces);
  }

  return '';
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
