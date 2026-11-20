import { planUnMandateGoals } from '../../../../shared/military/index.js';
import { listActiveWarSides } from '../premier/premierWarRepository.js';
import { listActiveUnWarMandates } from '../simulationUnWarMandateRepository.js';

// Pristup/neprijatelji UN kontingenta iz vazecih mandata (REQ-SW-552).
async function resolveUnMandateAccess(simulationId) {
  const mandates = await listActiveUnWarMandates(simulationId);
  const wars = await listActiveWarSides(simulationId);
  const plan = planUnMandateGoals(mandates, wars);
  return { enemyIds: plan.enemyIds, allyIds: plan.allyIds };
}

async function resolveUnMandateEnemyIds(simulationId) {
  return (await resolveUnMandateAccess(simulationId)).enemyIds;
}

export { resolveUnMandateAccess, resolveUnMandateEnemyIds };
