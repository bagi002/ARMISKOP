import { requestUnApi } from './simulationUnApiClient';

export async function createSimulationUnMembershipRequest(simulationId, payload) {
  return requestUnApi(simulationId, '/membership-requests', {
    body: { stateId: Number(payload.stateId) },
    fallbackMessage: 'Doslo je do greske prilikom podnosenja zahteva za ulazak u UN.'
  });
}

export async function voteSimulationUnMembershipRequest(simulationId, requestId, payload) {
  return requestUnApi(simulationId, `/membership-requests/${requestId}/votes`, {
    body: {
      voterStateId: Number(payload.voterStateId),
      vote: payload.vote
    },
    fallbackMessage: 'Doslo je do greske prilikom glasanja o zahtevu za clanstvo u UN.'
  });
}

export async function closeSimulationUnMembershipRequest(simulationId, requestId) {
  return requestUnApi(simulationId, `/membership-requests/${requestId}/close`, {
    fallbackMessage: 'Doslo je do greske prilikom zatvaranja glasanja o prijemu.'
  });
}

export async function endSimulationUnMembership(simulationId, stateId, payload) {
  return requestUnApi(simulationId, `/members/${stateId}`, {
    method: 'DELETE',
    body: { mode: payload?.mode ?? 'withdrawal' },
    fallbackMessage: 'Doslo je do greske prilikom prestanka clanstva u UN.'
  });
}
