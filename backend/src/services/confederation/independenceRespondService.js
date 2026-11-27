import {
  INDEPENDENCE_STATUS,
  requirePassageTurns,
  requireSplitPercent
} from '../../../../shared/confederation/index.js';
import { resolveTreatyEndTurn } from '../../../../shared/diplomacy/index.js';
import {
  findIndependenceCrisis,
  findOpenCrisisByDecision,
  markCrisisPeaceful,
  markCrisisWar
} from '../../repositories/confederation/independenceCrisisRepository.js';
import { applySecessionUnitSplits } from '../../repositories/confederation/secessionUnitSplitRepository.js';
import { insertTreaty } from '../../repositories/diplomacy/treatyRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { insertSimulationWar } from '../../repositories/simulationWarRepository.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { scheduleConfederationCollapseIfSingleton } from './confederationCollapseService.js';
import { syncConfederationMemberWars } from './confederationMemberWarSyncService.js';
import { listRemainingFederalStateIds, loadNamedState } from './independenceServiceShared.js';
import { clearCollapseSchedule } from '../../repositories/confederation/confederationCollapseScheduleRepository.js';

async function loadOpenCrisis(simulationId, crisisId) {
  const crisis = await findIndependenceCrisis(simulationId, crisisId);
  if (!crisis) throw notFoundError('Kriza nezavisnosti nije pronadjena.', 'crisis_missing');
  if (crisis.status !== INDEPENDENCE_STATUS.AWAITING) {
    throw conflictError('Kriza nezavisnosti je vec rijesena.', 'crisis_closed');
  }
  return crisis;
}

async function respondIndependenceWithWar(simulationId, crisisId) {
  const crisis = await loadOpenCrisis(simulationId, crisisId);
  const confederation = await loadNamedState(simulationId, crisis.confederationStateId);
  const republic = await loadNamedState(simulationId, crisis.republicStateId);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const warId = await insertSimulationWar(simulationId, {
    name: `Rat za nezavisnost ${republic.name}`,
    sideAName: confederation.name,
    sideBName: republic.name,
    sideAParticipantIds: [confederation.id],
    sideBParticipantIds: [republic.id]
  });
  await markCrisisWar(crisis.id, { warId, responseTurn: turnNumber });
  // U ratu nema raspada; raspored se brise dok traje rat (REQ-SW-667).
  await clearCollapseSchedule(simulationId, confederation.id);
  // REQ-SW-694: lojalne clanice ulaze u gradjanski rat (AI / pending igrac).
  await syncConfederationMemberWars(simulationId, { warId, allowDeclare: false });
  return { crisisId: crisis.id, response: 'war', warId, confederationName: confederation.name, republicName: republic.name };
}

async function respondIndependencePeacefully(simulationId, crisisId, {
  passageTurns, splitPercent, targetArmyId = null
} = {}) {
  const crisis = await loadOpenCrisis(simulationId, crisisId);
  const confederation = await loadNamedState(simulationId, crisis.confederationStateId);
  const republic = await loadNamedState(simulationId, crisis.republicStateId);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const turnsResult = requirePassageTurns(passageTurns);
  const percentResult = requireSplitPercent(splitPercent);
  if (turnsResult.error) throw conflictError(turnsResult.error, 'passage_turns_required');
  if (percentResult.error) throw conflictError(percentResult.error, 'split_percent_required');
  const turns = turnsResult.value;
  const percent = percentResult.value;
  const federalStateIds = await listRemainingFederalStateIds(simulationId, confederation.id);

  const split = await applySecessionUnitSplits(simulationId, {
    federalStateIds,
    republicStateId: republic.id,
    republicName: republic.name,
    splitPercent: percent,
    targetArmyId
  });

  await insertTreaty(simulationId, {
    kind: 'passage',
    stateAId: confederation.id,
    stateBId: republic.id,
    granteeStateId: confederation.id,
    terms: {
      durationTurns: turns,
      direction: 'to_sender',
      secessionWithdrawal: true,
      crisisId: crisis.id,
      republicStateId: republic.id,
      confederationStateId: confederation.id,
      targetArmyId: split.targetArmyId ?? targetArmyId ?? null
    },
    offerId: null,
    startTurn: turnNumber,
    endTurn: resolveTreatyEndTurn('passage', turnNumber, { durationTurns: turns })
  });

  await markCrisisPeaceful(crisis.id, {
    passageTurns: turns,
    splitPercent: percent,
    targetArmyId: split.targetArmyId ?? targetArmyId,
    responseTurn: turnNumber
  });

  // Posle mirnog odgovora: ako je ostala jedna clanica i KF nije u ratu, krece 5 poteza do raspada.
  const collapseSchedule = await scheduleConfederationCollapseIfSingleton(simulationId, confederation.id);

  return {
    crisisId: crisis.id,
    response: 'peaceful',
    passageTurns: turns,
    splitPercent: percent,
    splitCount: split.splitCount,
    targetArmyId: split.targetArmyId ?? null,
    confederationName: confederation.name,
    republicName: republic.name,
    collapseSchedule
  };
}

async function respondIndependenceCrisis(simulationId, crisisId, payload = {}) {
  const response = payload.response === 'war' ? 'war' : payload.response === 'peaceful' ? 'peaceful' : null;
  if (!response) throw conflictError('Odgovor mora biti "war" ili "peaceful".', 'invalid_response');
  return withTransaction(async () => {
    if (response === 'war') return respondIndependenceWithWar(simulationId, crisisId);
    return respondIndependencePeacefully(simulationId, crisisId, payload);
  });
}

async function respondIndependenceByDecision(simulationId, decision, answer, extras = {}) {
  const crisis = await findOpenCrisisByDecision(simulationId, decision.id)
    ?? (decision.payload?.crisisId
      ? await findIndependenceCrisis(simulationId, Number(decision.payload.crisisId))
      : null);
  if (!crisis || crisis.status !== INDEPENDENCE_STATUS.AWAITING) {
    throw conflictError('Kriza nezavisnosti za ovu odluku vise nije otvorena.', 'crisis_closed');
  }
  if (answer === 'war' || answer === 'confirm') {
    return respondIndependenceWithWar(simulationId, crisis.id);
  }
  if (answer === 'peaceful' || answer === 'reject') {
    return respondIndependencePeacefully(simulationId, crisis.id, {
      passageTurns: extras.passageTurns ?? decision.payload?.passageTurns,
      splitPercent: extras.splitPercent ?? decision.payload?.splitPercent,
      targetArmyId: extras.targetArmyId ?? decision.payload?.targetArmyId
    });
  }
  throw conflictError('Nepoznat odgovor na krizu nezavisnosti.', 'invalid_response');
}

export {
  loadOpenCrisis,
  respondIndependenceByDecision,
  respondIndependenceCrisis,
  respondIndependencePeacefully,
  respondIndependenceWithWar
};
