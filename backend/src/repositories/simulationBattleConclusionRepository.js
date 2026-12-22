import { resolveConclusionEligibility } from '../combat/territoryPolicy.js';
import { conflictError } from '../services/warErrors.js';
import { settleBattle } from './simulationBattleSettlementRepository.js';
import { loadActiveBattleContext, withTransaction } from './simulationWarWriteHelpers.js';

function ensureConclusionAllowed(battleRow, role) {
  if (battleRow.origin === 'contact') {
    throw conflictError('Bitka susreta se zavrsava po pragovima snage ili povlacenjem jedne strane.', 'contact_battle_conclusion');
  }

  const eligibility = resolveConclusionEligibility({
    targetTerritory: Number(battleRow.target_territory),
    frontPosition: Number(battleRow.front_position)
  });

  if (role === 'attacker' && !eligibility.canAttackerConclude) {
    throw conflictError(
      `Napadac moze zavrsiti bitku tek na ${eligibility.attackerThreshold} km² zauzete ciljane teritorije, trenutno je front na ${battleRow.front_position} km².`,
      'attacker_threshold_not_reached'
    );
  }

  if (role === 'defender' && !eligibility.canDefenderConclude) {
    throw conflictError(
      `Odbrana moze zavrsiti bitku tek kada je u plusu bar 1 km², trenutno je front na ${battleRow.front_position} km².`,
      'defender_threshold_not_reached'
    );
  }
}

async function concludeBattleOnRequest(simulationId, warId, battleId, payload) {
  return withTransaction(async () => {
    const { simulation, battleRow } = await loadActiveBattleContext(simulationId, warId, battleId, payload.expectedVersion);
    ensureConclusionAllowed(battleRow, payload.role);

    const completionReason = payload.role === 'attacker' ? 'attacker_request' : 'defender_request';
    const settlement = await settleBattle(battleRow, { completionReason, simulation });

    return { battleId: Number(battleRow.id), ...settlement };
  });
}

export { concludeBattleOnRequest };
