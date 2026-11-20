import { requestUnApi } from './simulationUnApiClient';

export async function contributePeacekeepingBattalion(simulationId, payload) {
  return requestUnApi(simulationId, '/peacekeeping/contribute', {
    body: {
      contributorStateId: Number(payload.contributorStateId),
      armyId: Number(payload.armyId),
      groupId: Number(payload.groupId),
      unArmyId: payload.unArmyId ? Number(payload.unArmyId) : undefined
    },
    fallbackMessage: 'Doslo je do greske pri slanju bataljona u mirovnu misiju.'
  });
}
