import { requestUnApi } from './simulationUnApiClient';
import { buildMeasurePayload } from '../utils/simulationUnMeasureUi';

function normalizeRulesPayload(rules) {
  return (rules ?? []).map((rule) => ({
    kind: rule.kind,
    type: rule.type,
    category: rule.category ?? null,
    amount: rule.amount === null || rule.amount === undefined || rule.amount === '' ? null : Number(rule.amount),
    targetScope: rule.targetScope === 'state' ? 'state' : 'global',
    targetStateId: rule.targetScope === 'state' ? Number(rule.targetStateId) : null
  }));
}

// Rezolucija: vrsta + rezolucije koje menja/ukida + odredbe (REQ-SW-203).
export async function createSimulationUnResolution(simulationId, payload) {
  const isRepeal = payload.resolutionKind === 'repeal';
  const rules = isRepeal ? [] : normalizeRulesPayload(payload.rules);

  return requestUnApi(simulationId, '/resolutions', {
    body: {
      title: payload.title?.trim(),
      description: payload.description?.trim(),
      proposerStateId: Number(payload.proposerStateId),
      resolutionKind: payload.resolutionKind ?? 'new',
      supersedesResolutionIds: payload.resolutionKind === 'new' ? [] : (payload.supersedesResolutionIds ?? []).map(Number),
      rules,
      measures: isRepeal ? [] : (payload.measures ?? []).map(buildMeasurePayload),
      imfLoanIds: isRepeal ? [] : (payload.imfLoanIds ?? []).map(Number),
      warMandate: !isRepeal && payload.warMandate?.enabled
        ? {
          warId: Number(payload.warMandate.warId),
          side: payload.warMandate.side,
          missionMode: payload.warMandate.missionMode || 'defend_only'
        }
        : null,
      peacekeepingMission: !isRepeal && payload.peacekeepingMission?.enabled
        ? {
          durationTurns: Number(payload.peacekeepingMission.durationTurns) || 12,
          ...(payload.peacekeepingMission.warId ? { warId: Number(payload.peacekeepingMission.warId) } : {})
        }
        : null
    },
    fallbackMessage: 'Došlo je do greške prilikom kreiranja UN rezolucije.'
  });
}

export async function voteSimulationUnResolution(simulationId, resolutionId, payload) {
  return requestUnApi(simulationId, `/resolutions/${resolutionId}/votes`, {
    body: {
      voterStateId: Number(payload.voterStateId),
      vote: payload.vote
    },
    fallbackMessage: 'Došlo je do greške prilikom glasanja o UN rezoluciji.'
  });
}

export async function closeSimulationUnResolution(simulationId, resolutionId) {
  return requestUnApi(simulationId, `/resolutions/${resolutionId}/close`, {
    fallbackMessage: 'Došlo je do greške prilikom zatvaranja glasanja o rezoluciji.'
  });
}
