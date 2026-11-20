import { buildUnResolutionPayload, pickUnProposal } from '../../../../shared/government/foreignUnProposalPolicy.js';
import { loadLatestArmyPoints, listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';

// Predlozi rezolucija i izlazak iz UN (REQ-SW-437, REQ-SW-446, REQ-SW-447, REQ-SW-565).
async function planUnProposal(world, params, snapshot) {
  const wars = await listActiveWarSides(world.simulationId);
  const points = await loadLatestArmyPoints(world.simulationId);
  return pickUnProposal(world, params, snapshot, wars, points);
}

function planLeaveUn(world, params) {
  if (!params.leaveUn || world.unMeasureCount < params.leaveUnMeasures) return null;
  return { type: 'leave', reason: `Izlazak iz UN: na nas vazi ${world.unMeasureCount} mjera UN (prag ${params.leaveUnMeasures})` };
}

function buildResolutionPayload(world, action) {
  return buildUnResolutionPayload(world, action);
}

export { buildResolutionPayload, planLeaveUn, planUnProposal };
