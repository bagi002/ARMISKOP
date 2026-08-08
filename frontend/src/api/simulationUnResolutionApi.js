import { requestUnApi } from './simulationUnApiClient';

function normalizeRulesPayload(rules) {
  return (rules ?? []).map((rule) => ({
    kind: rule.kind,
    type: rule.type,
    category: rule.category ?? null,
    amount: rule.amount === null || rule.amount === undefined || rule.amount === '' ? null : Number(rule.amount)
  }));
}

export async function createSimulationUnResolution(simulationId, payload) {
  return requestUnApi(simulationId, '/resolutions', {
    body: {
      title: payload.title?.trim(),
      description: payload.description?.trim(),
      proposerStateId: Number(payload.proposerStateId),
      targetScope: payload.targetScope,
      targetStateId:
        payload.targetScope === 'state' && payload.targetStateId !== null && payload.targetStateId !== undefined
          ? Number(payload.targetStateId)
          : null,
      rules: normalizeRulesPayload(payload.rules)
    },
    fallbackMessage: 'Doslo je do greske prilikom kreiranja UN rezolucije.'
  });
}

export async function voteSimulationUnResolution(simulationId, resolutionId, payload) {
  return requestUnApi(simulationId, `/resolutions/${resolutionId}/votes`, {
    body: {
      voterStateId: Number(payload.voterStateId),
      vote: payload.vote
    },
    fallbackMessage: 'Doslo je do greske prilikom glasanja o UN rezoluciji.'
  });
}

export async function closeSimulationUnResolution(simulationId, resolutionId) {
  return requestUnApi(simulationId, `/resolutions/${resolutionId}/close`, {
    fallbackMessage: 'Doslo je do greske prilikom zatvaranja glasanja o rezoluciji.'
  });
}

export async function revokeSimulationUnResolution(simulationId, resolutionId) {
  return requestUnApi(simulationId, `/resolutions/${resolutionId}/revoke`, {
    fallbackMessage: 'Doslo je do greske prilikom stavljanja rezolucije van snage.'
  });
}
