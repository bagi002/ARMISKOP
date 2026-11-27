import { assessSecessionMilitaryPressure } from '../../../../shared/confederation/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { all } from '../../config/database.js';

// Vojna utrka KF vs separatisti (REQ-SW-693).

async function isConfederationState(simulationId, stateId) {
  const [row] = await all(
    `SELECT COALESCE(is_confederation, 0) AS is_confederation
       FROM simulation_states
      WHERE simulation_id = ? AND id = ?;`,
    [simulationId, stateId]
  );
  return Number(row?.is_confederation) === 1;
}

async function loadSecessionMilitaryPressure(simulationId, confederationStateId) {
  return cachedInPhase(`kfSecessionMilitary:${simulationId}:${confederationStateId}`, async () => {
    if (!(await isConfederationState(simulationId, confederationStateId))) {
      return {
        threats: [],
        anyCombinedBehind: false,
        anyFederalBehind: false,
        desireFactor: 1,
        forceTargetFactor: 1,
        active: false
      };
    }
    const members = await listConfederationRules(simulationId, confederationStateId);
    const pointsByStateId = await loadLatestArmyPoints(simulationId);
    return assessSecessionMilitaryPressure({
      confederationStateId,
      members,
      pointsByStateId
    });
  });
}

export { isConfederationState, loadSecessionMilitaryPressure };
