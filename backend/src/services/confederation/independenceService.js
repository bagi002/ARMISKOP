import {
  INDEPENDENCE_STATUS,
  requirePassageTurns,
  requireSplitPercent
} from '../../../../shared/confederation/index.js';
import { resolveTreatyEndTurn } from '../../../../shared/diplomacy/index.js';
import {
  deleteConfederationMember,
  findConfederationMembership,
  findStateFlags,
  hasActiveBattle
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import {
  findIndependenceCrisis,
  findOpenCrisisByDecision,
  findOpenCrisisForRepublic,
  insertIndependenceCrisis,
  listOpenCrisesForConfederation,
  markCrisisPeaceful,
  markCrisisWar,
  updateCrisisPendingDecision
} from '../../repositories/confederation/independenceCrisisRepository.js';
import { applySecessionUnitSplits } from '../../repositories/confederation/secessionUnitSplitRepository.js';
import { insertTreaty } from '../../repositories/diplomacy/treatyRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { all } from '../../config/database.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { insertSimulationWar } from '../../repositories/simulationWarRepository.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { conflictError, notFoundError } from '../warErrors.js';

async function listRemainingFederalStateIds(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT member_state_id FROM simulation_confederation_members
     WHERE simulation_id = ? AND confederation_state_id = ?;`,
    [simulationId, confederationStateId]
  );
  return [Number(confederationStateId), ...rows.map((row) => Number(row.member_state_id))];
}

async function loadNamedState(simulationId, stateId) {
  const state = await findStateFlags(simulationId, stateId);
  if (!state) throw notFoundError('Drzava nije pronadjena.', 'state_missing');
  return state;
}

// REQ-SW-523: clanstvo se brise odmah; konfederacija dobija odluku independence_response.
async function declareIndependence(simulationId, republicStateId, { skipPendingDecision = false } = {}) {
  return withTransaction(async () => {
    const republic = await loadNamedState(simulationId, republicStateId);
    if (republic.isConfederation) throw conflictError('Konfederacija ne moze proglasiti nezavisnost od sebe.', 'invalid_republic');
    const membership = await findConfederationMembership(simulationId, republicStateId);
    if (!membership) throw conflictError('Drzava nije clanica konfederacije.', 'not_a_member');
    if (await hasActiveBattle(simulationId, republicStateId)) {
      throw conflictError('Clanica je teritorijalni nosilac aktivne bitke i ne moze proglasiti nezavisnost.', 'active_battle');
    }
    if (await findOpenCrisisForRepublic(simulationId, republicStateId)) {
      throw conflictError('Vec postoji otvorena kriza nezavisnosti za ovu republiku.', 'crisis_open');
    }

    const confederation = await loadNamedState(simulationId, membership.confederationId);
    const turnNumber = await findSimulationTurnNumber(simulationId);
    await deleteConfederationMember(simulationId, republicStateId);
    const crisisId = await insertIndependenceCrisis({
      simulationId,
      confederationStateId: confederation.id,
      republicStateId: republic.id,
      declaredTurn: turnNumber
    });

    let pendingDecisionId = null;
    if (!skipPendingDecision) {
      pendingDecisionId = await createPendingDecision({
        simulationId,
        stateId: confederation.id,
        post: 'foreign',
        optionKey: 'foreign.consent',
        kind: 'independence_response',
        payload: {
          crisisId,
          republicId: republic.id,
          republicName: republic.name,
          confederationName: confederation.name
        },
        summary: `${republic.name} je proglasila nezavisnost od ${confederation.name}. Odgovori ratom ili mirnim rjesenjem.`,
        visibleTurn: turnNumber
      });
      await updateCrisisPendingDecision(crisisId, pendingDecisionId);
    }

    return {
      crisisId,
      pendingDecisionId,
      confederationId: confederation.id,
      confederationName: confederation.name,
      republicId: republic.id,
      republicName: republic.name,
      status: INDEPENDENCE_STATUS.AWAITING
    };
  });
}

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

  return {
    crisisId: crisis.id,
    response: 'peaceful',
    passageTurns: turns,
    splitPercent: percent,
    splitCount: split.splitCount,
    targetArmyId: split.targetArmyId ?? null,
    confederationName: confederation.name,
    republicName: republic.name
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

async function listConfederationIndependenceCrises(simulationId, confederationStateId) {
  return listOpenCrisesForConfederation(simulationId, confederationStateId);
}

export {
  declareIndependence,
  listConfederationIndependenceCrises,
  respondIndependenceByDecision,
  respondIndependenceCrisis,
  respondIndependencePeacefully,
  respondIndependenceWithWar
};
