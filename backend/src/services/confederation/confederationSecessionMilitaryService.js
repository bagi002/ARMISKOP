import { assessSecessionMilitaryPressure } from '../../../../shared/confederation/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { all } from '../../config/database.js';
import { loadRelationLookup } from '../../repositories/diplomacy/relationRepository.js';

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

// Stav republika za raspored vojske KF (Issue #339, REQ-SW-865): zelja za nezavisnoscu, sklonost jakoj KF
// i odnos KF-republika, uz vojnu snagu republike i KF u poenima (Issue #375, REQ-SW-893). Prazna lista za vojsku koja nije KF.
async function loadMemberGarrisonStance(simulationId, confederationStateId) {
  return cachedInPhase(`kfMemberGarrison:${simulationId}:${confederationStateId}`, async () => {
    if (!(await isConfederationState(simulationId, confederationStateId))) return [];
    const members = await listConfederationRules(simulationId, confederationStateId);
    const relationOf = await loadRelationLookup(simulationId);
    const pointsByStateId = await loadLatestArmyPoints(simulationId);
    const federalPoints = Number(pointsByStateId.get(Number(confederationStateId)) ?? 0);
    return members.map((member) => ({
      stateId: member.stateId,
      name: member.name,
      independenceDesire: member.independenceDesire,
      powerBias: member.powerBias,
      armyPoints: Number(pointsByStateId.get(Number(member.stateId)) ?? 0),
      federalPoints,
      relation: relationOf(confederationStateId, member.stateId)
    }));
  });
}

export { isConfederationState, loadMemberGarrisonStance, loadSecessionMilitaryPressure };
