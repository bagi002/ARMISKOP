import { assessMemberLeverage } from '../../../../shared/confederation/index.js';
import { decideIndependenceResponse } from '../../../../shared/government/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';

// Odgovor AI KF na proglasenje nezavisnosti (REQ-SW-523..526, REQ-SW-671): rat ili mir.

// Snaga i separatizam republike pomjeraju prag rata KF (REQ-SW-671); bez clanstva nema pomaka.
async function independenceWarShift(simulationId, confederationId, republicId) {
  const membership = await findMemberRules(simulationId, republicId);
  if (!membership || membership.confederationStateId !== Number(confederationId)) return 0;
  const strengths = await loadMemberStrengths(simulationId, confederationId);
  return assessMemberLeverage({ stance: membership, strength: strengths.get(republicId) }).warThresholdShift;
}

async function answerIndependenceCrises(simulationId, consent, relationOf, report) {
  for (const decision of await listOpenDecisionsByKind(simulationId, 'independence_response')) {
    const params = consent.get(decision.stateId);
    if (!params) continue;
    try {
      const verdict = decideIndependenceResponse({
        relation: relationOf(decision.stateId, Number(decision.payload.republicId)),
        warThresholdShift: await independenceWarShift(simulationId, decision.stateId, Number(decision.payload.republicId))
      }, params);
      await answerPendingDecision(
        simulationId,
        decision.stateId,
        decision.id,
        verdict.response,
        `Ministar spoljnih poslova: ${verdict.reason}.`,
        {
          passageTurns: verdict.passageTurns ?? params.independencePassageTurns,
          splitPercent: verdict.splitPercent ?? params.independenceSplitPercent
        }
      );
      report(decision.stateId, `Nezavisnost ${decision.payload.republicName}: ${verdict.response} (${verdict.reason})`);
    } catch (error) {
      report(decision.stateId, `Nezavisnost ${decision.payload.republicName}: greska (${error.message})`);
    }
  }
}

export { answerIndependenceCrises, independenceWarShift };
