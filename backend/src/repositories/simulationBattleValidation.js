import { all } from '../config/database.js';
import { resolveBattleCooldown } from '../combat/warLifecyclePolicy.js';
import { conflictError, notFoundError, validationError } from '../services/warErrors.js';
import { resolveTerritoryReservationsByState } from './simulationWarSharedRepository.js';

async function ensureBattleCooldown(warRow, simulation) {
  const cooldown = resolveBattleCooldown({ lastBattleTurnNumber: warRow.last_battle_turn_number }, simulation.turnNumber);

  if (!cooldown.canCreateBattle) {
    throw conflictError(
      `Nova bitka je moguca tek u potezu ${cooldown.nextAvailableTurn}, jos ${cooldown.turnsRemaining} poteza hladjenja.`,
      'battle_cooldown_active'
    );
  }
}

function resolveLeadingParticipant(participantRows, participantId, roleLabel) {
  const participantRow = participantRows.find((participant) => Number(participant.id) === Number(participantId));

  if (!participantRow) {
    throw notFoundError(`${roleLabel} nije ucesnik ovog rata.`, 'leading_actor_not_participant');
  }

  if (participantRow.status !== 'active') {
    throw conflictError(`${roleLabel} vise nije aktivan ucesnik ovog rata.`, 'leading_actor_not_active');
  }

  return participantRow;
}

async function resolveAvailableTerritory(simulationId, stateId, stateLabel) {
  const [stateRow] = await all('SELECT id, name, territories FROM simulation_states WHERE simulation_id = ? AND id = ?;', [
    simulationId,
    stateId
  ]);

  if (!stateRow) {
    throw notFoundError(`${stateLabel} nije pronadjena u ovoj simulaciji.`, 'state_not_found');
  }

  const reservationsByStateId = await resolveTerritoryReservationsByState(simulationId);
  const reserved = reservationsByStateId.get(Number(stateId)) ?? 0;

  return {
    stateName: stateRow.name,
    territories: Number(stateRow.territories),
    reserved,
    available: Math.max(0, Number(stateRow.territories) - reserved)
  };
}

async function validateTerritoryReservations(simulationId, payload, territorialActors) {
  const defenderTerritory = await resolveAvailableTerritory(
    simulationId,
    territorialActors.defender.stateId,
    'Ciljana odbrambena drzava'
  );
  const attackerTerritory = await resolveAvailableTerritory(
    simulationId,
    territorialActors.attacker.stateId,
    'Napadacka drzava'
  );

  if (payload.targetTerritory > defenderTerritory.available) {
    throw conflictError(
      `Ciljana teritorija (${payload.targetTerritory} km2) prevazilazi raspolozivih ${defenderTerritory.available} km2 drzave ${defenderTerritory.stateName}.`,
      'target_territory_unavailable'
    );
  }

  if (payload.backlineTerritory > attackerTerritory.available) {
    throw conflictError(
      `Zaledje (${payload.backlineTerritory} km2) prevazilazi raspolozivih ${attackerTerritory.available} km2 drzave ${attackerTerritory.stateName}.`,
      'backline_territory_unavailable'
    );
  }
}

function ensureSideStrength(sideLabel, strength) {
  if (strength.groundOccupationQuantity === 0) {
    throw validationError(
      `${sideLabel} mora imati najmanje jedno kopneno sredstvo (oklopna vozila, artiljerija ili tenkovi).`,
      'missing_ground_component'
    );
  }
}

export { ensureBattleCooldown, ensureSideStrength, resolveLeadingParticipant, validateTerritoryReservations };
