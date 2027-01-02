import {
  SECESSION_PREPARATION, isArmyLimitBlocking, resolveLimitStrength
} from '../../../../shared/confederation/index.js';
import { countStateSoldiers, findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadStateWeaponRoom } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { loadSecessionPreparation } from './secessionPreparationService.js';

// Vojska AI republike koja se priprema za izlazak (REQ-SW-1807..1809).
// { level, rules, limitStrength, blocked } ili null kad republika ne priprema ili joj vojska nije dozvoljena.
async function loadPreparationArmy(simulationId, stateId) {
  const preparation = await loadSecessionPreparation(simulationId, stateId);
  if (!preparation) return null;
  const rules = await findMemberRules(simulationId, stateId);
  if (!rules?.armyAllowed) return null;
  const pointsOf = await loadLatestArmyPoints(simulationId);
  const points = Number(pointsOf.get(Number(stateId))) || 0;
  const federal = Math.max(0, (Number(pointsOf.get(Number(preparation.confederationId))) || 0) - points);
  const limitStrength = resolveLimitStrength(rules, { points, soldiers: await countStateSoldiers(simulationId, stateId) });
  const blocked = isArmyLimitBlocking({
    limitStrength, weaponRoom: await loadStateWeaponRoom(simulationId, stateId), neededStrength: federal * SECESSION_PREPARATION.forceShareTarget / 100
  });
  return { level: preparation.level, rules, limitStrength, blocked };
}

export { loadPreparationArmy };
