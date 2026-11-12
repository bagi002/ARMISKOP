import { WAR_STATUS, worseWarStatus } from '../../../shared/economy/index.js';
import { resolveConfederationMembersById } from './simulationConfederationWarRepository.js';
import { listSimulationWars } from './simulationWarReadRepository.js';

function resolveParticipantStatus(war, participant) {
  if (!war.leadingSide) return WAR_STATUS.EVEN;
  return participant.side === war.leadingSide ? WAR_STATUS.WINNING : WAR_STATUS.LOSING;
}

// Ratni status drzava za ratnu selidbu (REQ-SW-304): pobednik je vodeca strana rata (teritorija, pa unisteni poeni).
// Clanice konfederacije koja ratuje dele njen status; drzava u vise ratova dobija najlosiji status.
async function loadWarStatusesByState(simulationId) {
  const statuses = new Map();
  const snapshot = await listSimulationWars(simulationId);
  if (!snapshot) return statuses;
  const membersByConfederationId = await resolveConfederationMembersById(simulationId);
  const mark = (stateId, status) => statuses.set(stateId, worseWarStatus(statuses.get(stateId), status));
  snapshot.wars
    .filter((war) => war.status === 'active')
    .forEach((war) => {
      war.participants
        .filter((participant) => participant.status === 'active' && participant.stateId)
        .forEach((participant) => {
          const status = resolveParticipantStatus(war, participant);
          mark(participant.stateId, status);
          (membersByConfederationId.get(participant.stateId) ?? []).forEach((member) => mark(member.stateId, status));
        });
    });
  return statuses;
}

export { loadWarStatusesByState };
