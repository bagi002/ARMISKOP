import { describeIndependenceVotes } from '../../../../shared/confederation/index.js';
import { decideIndependenceResponse } from '../../../../shared/government/index.js';
import { findIndependenceCrisis } from '../../repositories/confederation/independenceCrisisRepository.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadSecessionForce } from '../confederation/secessionForceService.js';
import { isWaitingForIndependenceVotes, loadIndependenceTally } from '../confederation/independenceVoteService.js';
import { answerPendingDecision } from '../government/pendingDecisionService.js';

// Odgovor AI KF na proglasenje nezavisnosti (REQ-SW-523..526, REQ-SW-760): rat ili mir po odnosu snaga.
// Clanstvo je u tom trenutku vec obrisano, pa se snaga cita iz vojnih poena, a ne iz clanskih pravila.
// REQ-SW-802: odlucuje glasanje clanica; pravilo KF vazi samo kada nema datih glasova.

async function decideByVoteOrForce(simulationId, decision, params, relationOf) {
  const crisis = await findIndependenceCrisis(simulationId, Number(decision.payload.crisisId));
  const tally = crisis ? await loadIndependenceTally(simulationId, crisis) : null;
  if (tally?.outcome) {
    return {
      response: tally.outcome,
      passageTurns: params.independencePassageTurns,
      splitPercent: params.independenceSplitPercent,
      reason: 'odgovor po glasanju clanica',
      detail: describeIndependenceVotes(tally)
    };
  }
  return decideIndependenceResponse({
    relation: relationOf(decision.stateId, Number(decision.payload.republicId)),
    force: await loadSecessionForce(simulationId, decision.stateId, Number(decision.payload.republicId))
  }, params);
}

async function answerIndependenceCrises(simulationId, consent, relationOf, report) {
  const turnNumber = await findSimulationTurnNumber(simulationId);
  for (const decision of await listOpenDecisionsByKind(simulationId, 'independence_response')) {
    const params = consent.get(decision.stateId);
    if (!params) continue;
    try {
      const vote = { crisisId: decision.payload.crisisId, sinceTurn: decision.createdTurn };
      if (await isWaitingForIndependenceVotes(simulationId, vote, turnNumber)) {
        report(decision.stateId, `Nezavisnost ${decision.payload.republicName}: ceka glasanje clanica`);
        continue;
      }
      const verdict = await decideByVoteOrForce(simulationId, decision, params, relationOf);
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
      report(decision.stateId, `Nezavisnost ${decision.payload.republicName}: ${verdict.response} (${verdict.detail ?? verdict.reason})`);
    } catch (error) {
      report(decision.stateId, `Nezavisnost ${decision.payload.republicName}: greska (${error.message})`);
    }
  }
}

export { answerIndependenceCrises };
