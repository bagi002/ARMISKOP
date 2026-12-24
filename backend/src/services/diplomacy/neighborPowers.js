import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { loadNeighbors } from '../premier/premierWorldService.js';

// Susjedi kao sile (REQ-SW-1441, REQ-SW-1445): umjesto članice susjed je njena konfederacija. Republika gleda svoju
// granicu, a konfederacija granice svih članica; sopstvena sila nikad nije susjed.
function resolvePowerOf(confederationOf) {
  return (id) => confederationOf.get(Number(id)) ?? Number(id);
}

function collectNeighborPowers({ stateId, confederationOf, neighborsOf }) {
  const powerOf = resolvePowerOf(confederationOf);
  const members = [...confederationOf].filter(([, confederationId]) => Number(confederationId) === stateId).map(([memberId]) => Number(memberId));
  const powers = new Set([stateId, ...members].flatMap((id) => [...(neighborsOf.get(id) ?? [])]).map(powerOf));
  powers.delete(powerOf(stateId));
  return powers;
}

async function loadNeighborPowers(simulationId, stateId) {
  const [confederationOf, neighborsOf] = await Promise.all([loadConfederationOfMembers(simulationId), loadNeighbors(simulationId)]);
  return collectNeighborPowers({ stateId, confederationOf, neighborsOf });
}

export { collectNeighborPowers, loadNeighborPowers, resolvePowerOf };
