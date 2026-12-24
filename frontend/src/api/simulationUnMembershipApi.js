import { requestUnApi } from './simulationUnApiClient';

export async function createSimulationUnMembershipRequest(simulationId, payload) {
  return requestUnApi(simulationId, '/membership-requests', {
    body: { stateId: Number(payload.stateId) },
    fallbackMessage: 'Došlo je do greške prilikom podnošenja zahtjeva za ulazak u UN.'
  });
}

export async function voteSimulationUnMembershipRequest(simulationId, requestId, payload) {
  return requestUnApi(simulationId, `/membership-requests/${requestId}/votes`, {
    body: {
      voterStateId: Number(payload.voterStateId),
      vote: payload.vote
    },
    fallbackMessage: 'Došlo je do greške prilikom glasanja o zahtjevu za članstvo u UN.'
  });
}

export async function closeSimulationUnMembershipRequest(simulationId, requestId) {
  return requestUnApi(simulationId, `/membership-requests/${requestId}/close`, {
    fallbackMessage: 'Došlo je do greške prilikom zatvaranja glasanja o prijemu.'
  });
}

export async function endSimulationUnMembership(simulationId, stateId, payload) {
  return requestUnApi(simulationId, `/members/${stateId}`, {
    method: 'DELETE',
    body: { mode: payload?.mode ?? 'withdrawal' },
    fallbackMessage: 'Došlo je do greške prilikom prestanka članstva u UN.'
  });
}
