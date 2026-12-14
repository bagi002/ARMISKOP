import { decideIndependenceResponse } from '../../../../shared/government/index.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { loadSecessionForce } from '../confederation/secessionForceService.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';

// Odgovor AI KF na proglasenje nezavisnosti (REQ-SW-523..526, REQ-SW-760): rat ili mir po odnosu snaga.
// Clanstvo je u tom trenutku vec obrisano, pa se snaga cita iz vojnih poena, a ne iz clanskih pravila.

async function answerIndependenceCrises(simulationId, consent, relationOf, report) {
  for (const decision of await listOpenDecisionsByKind(simulationId, 'independence_response')) {
    const params = consent.get(decision.stateId);
    if (!params) continue;
    try {
      const verdict = decideIndependenceResponse({
        relation: relationOf(decision.stateId, Number(decision.payload.republicId)),
        force: await loadSecessionForce(simulationId, decision.stateId, Number(decision.payload.republicId))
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

export { answerIndependenceCrises };
