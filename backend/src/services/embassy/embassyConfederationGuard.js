import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';

// Clanice KF ne grade ambasade medjusobno ni u KF / KF u clanici (REQ-SW-659).

function resolveConfederationEmbassyBlocker(stateId, hostId, confederationOf) {
  const senderKf = confederationOf.get(Number(stateId)) ?? null;
  const hostKf = confederationOf.get(Number(hostId)) ?? null;
  if (senderKf != null && senderKf === hostKf) {
    return 'Clanice iste konfederacije ne grade ambasade jedna u drugoj.';
  }
  if (senderKf != null && senderKf === Number(hostId)) {
    return 'Clanica ne gradi ambasadu u svojoj konfederaciji.';
  }
  if (hostKf != null && hostKf === Number(stateId)) {
    return 'Konfederacija ne gradi ambasadu u svojoj clanici.';
  }
  return null;
}

async function loadConfederationEmbassyBlocker(simulationId, stateId, hostId) {
  return resolveConfederationEmbassyBlocker(stateId, hostId, await loadConfederationOfMembers(simulationId));
}

export { loadConfederationEmbassyBlocker, resolveConfederationEmbassyBlocker };
