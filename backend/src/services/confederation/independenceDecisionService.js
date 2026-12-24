import {
  INDEPENDENCE_STATUS, describeIndependenceVotes, requirePassageTurns, requireSplitPercent, summarizeIndependenceVotes
} from '../../../../shared/confederation/index.js';
import { normalizeMandateParams } from '../../../../shared/government/index.js';
import {
  findIndependenceCrisis,
  findOpenCrisisByDecision,
  saveCrisisVote
} from '../../repositories/confederation/independenceCrisisRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { conflictError } from '../warErrors.js';
import { respondIndependencePeacefully, respondIndependenceWithWar } from './independenceRespondService.js';
import { closeIndependenceVotes, loadIndependenceTally } from './independenceVoteService.js';

// Odgovor vlade konfederacije na krizu nezavisnosti (REQ-SW-523, REQ-SW-802). Ishod glasanja clanica ima prednost
// nad izborom vlade (igraca ili AI); bez datih glasova vazi izbor vlade kao ranije.
function requestedResponse(answer) {
  if (answer === 'war' || answer === 'confirm') return 'war';
  if (answer === 'peaceful' || answer === 'reject') return 'peaceful';
  throw conflictError('Nepoznat odgovor na krizu nezavisnosti.', 'invalid_response');
}

function firstValid(read, values) {
  return values.map((value) => read(value)).find((result) => !result.error)?.value;
}

// Glasanje trazi mir, a vlada nije unijela uslove: podrazumijevani uslovi opcije foreign.consent.
function resolvePeaceTerms(decision, extras, forced) {
  const terms = {
    passageTurns: extras.passageTurns ?? decision.payload?.passageTurns,
    splitPercent: extras.splitPercent ?? decision.payload?.splitPercent,
    targetArmyId: extras.targetArmyId ?? decision.payload?.targetArmyId
  };
  if (!forced) return terms;
  const defaults = normalizeMandateParams('foreign.consent', {});
  return {
    ...terms,
    passageTurns: firstValid(requirePassageTurns, [terms.passageTurns, defaults.independencePassageTurns]),
    splitPercent: firstValid(requireSplitPercent, [terms.splitPercent, defaults.independenceSplitPercent])
  };
}

async function respondIndependenceByDecision(simulationId, decision, answer, extras = {}) {
  const crisis = await findOpenCrisisByDecision(simulationId, decision.id)
    ?? (decision.payload?.crisisId
      ? await findIndependenceCrisis(simulationId, Number(decision.payload.crisisId))
      : null);
  if (!crisis || crisis.status !== INDEPENDENCE_STATUS.AWAITING) {
    throw conflictError('Kriza nezavisnosti za ovu odluku više nije otvorena.', 'crisis_closed');
  }
  const requested = requestedResponse(answer);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  // Glas igraca koji nije stigao do odgovora konfederacije istice i ne racuna se.
  await closeIndependenceVotes(simulationId, { crisisId: crisis.id, sinceTurn: crisis.declaredTurn }, turnNumber, 'Glasanje je završeno.');
  const tally = await loadIndependenceTally(simulationId, crisis, { settle: true });
  const response = tally.outcome ?? requested;
  if (tally.cast) await saveCrisisVote(crisis.id, summarizeIndependenceVotes(tally));
  const result = response === 'war'
    ? await respondIndependenceWithWar(simulationId, crisis.id)
    : await respondIndependencePeacefully(simulationId, crisis.id, resolvePeaceTerms(decision, extras, requested !== 'peaceful'));
  return { ...result, vote: tally.cast ? summarizeIndependenceVotes(tally) : null, voteNote: tally.cast ? describeIndependenceVotes(tally) : null };
}

export { respondIndependenceByDecision };
