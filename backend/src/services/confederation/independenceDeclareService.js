import { INDEPENDENCE_STATUS, REINTEGRATION_PEACE_TURNS } from '../../../../shared/confederation/index.js';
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
import { hasRecentReintegration, snapshotSecessionMembership } from '../../repositories/confederation/secessionSettlementRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { conflictError } from '../warErrors.js';
import { loadNamedState } from './independenceServiceShared.js';

// REQ-SW-523: clanstvo se brise odmah; KF dobija independence_response.
// Raspad na jednu clanicu nije instant — tek posle odgovora i 5 poteza mira (REQ-SW-667).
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
    if (await hasRecentReintegration(simulationId, confederation.id, republic.id, turnNumber)) {
      throw conflictError(`Republika je vraćena u konfederaciju mirovnim sporazumom i ${REINTEGRATION_PEACE_TURNS} poteza ne može ponovo proglasiti nezavisnost.`, 'recent_reintegration');
    }
    const formerMembership = await snapshotSecessionMembership(simulationId, republicStateId);
    await deleteConfederationMember(simulationId, republicStateId);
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

export { declareIndependence };
