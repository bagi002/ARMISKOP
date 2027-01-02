import { INDEPENDENCE_STATUS } from '../../../../shared/confederation/index.js';
import {
  deleteConfederationMember,
  findConfederationMembership,
  hasActiveBattle
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import {
  findOpenCrisisForRepublic,
  insertIndependenceCrisis,
  updateCrisisPendingDecision
} from '../../repositories/confederation/independenceCrisisRepository.js';
import { snapshotSecessionMembership } from '../../repositories/confederation/secessionSettlementRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { conflictError } from '../warErrors.js';
import { loadNamedState } from './independenceServiceShared.js';
import { requestIndependenceVotes } from './independenceVoteService.js';
import { repatriateEngineersOnConfederationExit } from './confederationEngineerRepatriation.js';
import { syncTechnologyOwnership } from '../../repositories/science/technologyOwnershipRepository.js';

// REQ-SW-786: nema perioda cekanja poslije povratka u KF.
// REQ-SW-523: clanstvo se brise odmah; KF dobija independence_response.
// Raspad na jednu clanicu nije instant — tek posle odgovora i 5 poteza mira (REQ-SW-667).
async function declareIndependence(simulationId, republicStateId, { skipPendingDecision = false } = {}) {
  return withTransaction(async () => {
    const republic = await loadNamedState(simulationId, republicStateId);
    if (republic.isConfederation) throw conflictError('Konfederacija ne može proglasiti nezavisnost od sebe.', 'invalid_republic');
    const membership = await findConfederationMembership(simulationId, republicStateId);
    if (!membership) throw conflictError('Država nije članica konfederacije.', 'not_a_member');
    if (await hasActiveBattle(simulationId, republicStateId)) {
      throw conflictError('Članica je teritorijalni nosilac aktivne bitke u ratu konfederacije i ne može proglasiti nezavisnost.', 'active_battle');
    }
    if (await findOpenCrisisForRepublic(simulationId, republicStateId)) {
      throw conflictError('Već postoji otvorena kriza nezavisnosti za ovu republiku.', 'crisis_open');
    }

    const confederation = await loadNamedState(simulationId, membership.confederationId);
    const turnNumber = await findSimulationTurnNumber(simulationId);
    const formerMembership = await snapshotSecessionMembership(simulationId, republicStateId);
    await syncTechnologyOwnership(simulationId);
    await deleteConfederationMember(simulationId, republicStateId);
    // REQ-SW-819: zajednicko trziste rada prestaje; inzenjeri se vracaju u svoje drzave.
    const engineers = await repatriateEngineersOnConfederationExit(simulationId, {
      leavingStateId: republic.id, confederationStateId: confederation.id, turnNumber
    });
    // REQ-SW-1681: republika nosi isti nivo svake grane.
    await syncTechnologyOwnership(simulationId);
    const crisisId = await insertIndependenceCrisis({
      simulationId,
      confederationStateId: confederation.id,
      republicStateId: republic.id,
      declaredTurn: turnNumber,
      formerMembership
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
        summary: `${republic.name} je proglasila nezavisnost od ${confederation.name}. Rat ili mirni razlaz odlučuje glasanje članica (REQ-SW-802); bez glasova odgovara konfederacija.`,
        visibleTurn: turnNumber
      });
      await updateCrisisPendingDecision(crisisId, pendingDecisionId);
    }
    // REQ-SW-802: preostale clanice koje vode igraci glasaju same (mir / rat).
    await requestIndependenceVotes(simulationId, { crisisId, confederation, republic, turnNumber }, createPendingDecision);

    return {
      crisisId,
      pendingDecisionId,
      confederationId: confederation.id,
      confederationName: confederation.name,
      republicId: republic.id,
      republicName: republic.name,
      engineers,
      status: INDEPENDENCE_STATUS.AWAITING
    };
  });
}

export { declareIndependence };
