import { PREMIER_POST, isExileArmyReady, pickUprisingTarget, projectAppointment } from '../../../../shared/government/index.js';
import { invalidatePhaseCache } from '../../repositories/cache/phaseCache.js';
import { loadGovernmentWorkStateIds } from '../../repositories/confederationMembershipRepository.js';
import { loadDiplomatEngineerIds } from '../../repositories/embassy/embassyRepository.js';
import { listActiveWarSides, loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { attempt } from '../general/generalReport.js';
import { appointEngineerToPost } from '../government/governmentAppointment.js';
import { getUprisingOptionsRecord, launchUprisingRecord } from '../simulationUprisingService.js';
import { createOccupiedHandler } from './interiorOccupiedHandler.js';

// Ministar unutrasnjih poslova (REQ-SW-430..432): izbor premijera, okupirani gradovi, ustanak.

async function planSuccessor(world, params, turnNumber) {
  const posts = await listStateGovernmentPosts(world.stateId);
  if (posts.some((entry) => entry.post === PREMIER_POST)) return { actions: [], skipped: [], notes: ['Drzava ima premijera.'] };
  const busy = new Set(posts.map((entry) => entry.engineer?.id));
  const workStateIds = await loadGovernmentWorkStateIds(world.simulationId, world.stateId);
  const diplomatIds = await loadDiplomatEngineerIds(world.simulationId);
  const candidates = (await listSimulationEngineers(world.simulationId))
    .filter((engineer) => workStateIds.has(engineer.workStateId) && !diplomatIds.has(engineer.id) && (params.allowMinisters || !busy.has(engineer.id)))
    .map((engineer) => ({
      ...engineer,
      name: `${engineer.firstName} ${engineer.lastName}`,
      score: projectAppointment(posts, PREMIER_POST, engineer, turnNumber).coordination - 1
    }))
    .sort((left, right) => right.score - left.score || (right.level ?? 0) - (left.level ?? 0) || left.id - right.id);
  if (!candidates.length) return { actions: [], skipped: ['Drzava nema slobodnog inzenjera za premijera.'], notes: [] };
  const pick = candidates[0];
  return { actions: [{ engineer: pick, reason: `Premijer: imenovan ${pick.name} (koordinacija +${Math.round(pick.score * 100)}%)` }], skipped: [], notes: [] };
}

async function executeSuccessor({ simulationId, world, plan, report, turnNumber }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      const posts = await listStateGovernmentPosts(world.stateId);
      await withTransaction(() => appointEngineerToPost({
        simulationId, state: { id: world.stateId, name: world.stateName }, post: PREMIER_POST, engineer: action.engineer, posts, turnNumber
      }));
    });
  }
}

async function planUprising(world, params) {
  const options = await getUprisingOptionsRecord(world.simulationId, world.stateId);
  if (!options.canLaunch) return { actions: [], skipped: [], notes: [options.reason] };
  const points = await loadLatestArmyPoints(world.simulationId);
  // Priprema (REQ-SW-703): bez dovoljno vojske vlada u egzilu jos gradi gerilu.
  if (!isExileArmyReady(points.get(world.stateId) ?? 0, params)) {
    return { actions: [], skipped: [], notes: [`Priprema: gradimo gerilu (vojni poeni ${Math.round(points.get(world.stateId) ?? 0)} od ${params.minOwnPoints ?? 1}).`] };
  }
  const atWar = new Set((await listActiveWarSides(world.simulationId)).flatMap((war) => [...war.sides.A, ...war.sides.B]));
  const { pick, skipped } = pickUprisingTarget(options.targets, {
    ourPoints: points.get(world.stateId) ?? 0, pointsOf: (id) => points.get(id) ?? 0, atWar
  }, params);
  if (!pick) return { actions: [], skipped, notes: ['Nijedna meta ne ispunjava uslove ustanka.'] };
  return {
    actions: [{ targetId: pick.target.stateId, reason: `Ustanak u drzavi ${pick.target.name}: ${pick.target.cities.length} gradova, ${pick.population} stanovnika (${pick.reason})` }],
    skipped, notes: []
  };
}

async function executeUprising({ simulationId, world, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => launchUprisingRecord(simulationId, world.stateId, { targetStateId: action.targetId }));
    // Ustanak mijenja drzaoce celija; ostale drzave faze citaju svjezu mapu (REQ-SW-476).
    invalidatePhaseCache();
  }
}

const INTERIOR_HANDLERS = Object.freeze({
  'interior.successor': { plan: planSuccessor, execute: executeSuccessor },
  'interior.occupied': createOccupiedHandler(),
  'interior.uprising': { plan: planUprising, execute: executeUprising }
});

export { INTERIOR_HANDLERS };
