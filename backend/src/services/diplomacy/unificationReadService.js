import { loadUnificationWorld } from '../../repositories/unification/unificationPartiesRepository.js';
import { listFormerStates, listPendingUnifications, listStateUnifications } from '../../repositories/unification/unificationRepository.js';

// Dodaci pregledu diplomatije i kartici Odnosi (REQ-SW-643): ponude, razlog zabrane po drzavi i bivse drzave.
async function loadOverviewUnification(simulationId) {
  return { unifications: await listPendingUnifications(simulationId), formerStates: await listFormerStates(simulationId) };
}

async function loadStateUnification(simulationId, stateId) {
  const world = await loadUnificationWorld(simulationId);
  return {
    unifications: await listStateUnifications(simulationId, stateId),
    formerStates: await listFormerStates(simulationId),
    unificationOptions: [...world.states.values()]
      .filter((state) => state.id !== stateId && !state.isUnEntity)
      .map((state) => ({ stateId: state.id, blocker: world.blockerOf(stateId, state.id) }))
  };
}

export { loadOverviewUnification, loadStateUnification };
