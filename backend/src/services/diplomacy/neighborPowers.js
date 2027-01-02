import { collectNeighborPowers } from '../../../../shared/diplomacy/index.js';
import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { loadNeighbors } from '../premier/premierWorldService.js';

// Susjedne sile jedne države sa karte partije (REQ-SW-1441, REQ-SW-1445).
async function loadNeighborPowers(simulationId, stateId) {
  const [confederationOf, neighborsOf] = await Promise.all([loadConfederationOfMembers(simulationId), loadNeighbors(simulationId)]);
  return collectNeighborPowers({ stateId, confederationOf, neighborsOf });
}

export { loadNeighborPowers };
