import { decideUnificationOffer } from '../../../../shared/diplomacy/index.js';
import { findTurnNumber } from '../../repositories/diplomacy/relationRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadCurrentSnapshots } from '../../repositories/simulationStatisticsRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadUnificationWorld } from '../../repositories/unification/unificationPartiesRepository.js';
import { findUnification, listPendingUnifications, resolveUnification } from '../../repositories/unification/unificationRepository.js';
import { listActiveStateGoals } from '../../repositories/government/nationalGoalRepository.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import { executeUnification } from './unificationService.js';

// Faza na kraju poteza (REQ-SW-643), kad nijedna petlja po drzavama vise ne radi: odgovara AI drzava ili ministar
// spoljnih sa mandatom za sporazume, a ponuda bez odgovora istice.
async function answersAutomatically(stateId, aiStateIds) {
  return aiStateIds.has(stateId) || Boolean((await loadMandateOptionState(stateId, 'foreign.treaties', 'foreign')).enabled);
}

async function decide(simulationId, offer) {
  const world = await loadUnificationWorld(simulationId);
  const points = new Map((await loadCurrentSnapshots(simulationId)).states.map((state) => [state.stateId, state.armyPoints]));
  const absorbedGoals = await listActiveStateGoals(offer.absorbedStateId);
  const favorUnification = absorbedGoals.some((goal) => (
    goal.kind === 'unify_with' && Number(goal.params?.targetStateId) === Number(offer.hostStateId)
  ));
  return decideUnificationOffer({
    blocker: world.blockerOf(offer.hostStateId, offer.absorbedStateId),
    hostPoints: points.get(offer.hostStateId) ?? 0,
    ownPoints: points.get(offer.absorbedStateId) ?? 0,
    hostTerritory: world.states.get(offer.hostStateId)?.territoryKm2 ?? 0,
    ownTerritory: world.states.get(offer.absorbedStateId)?.territoryKm2 ?? 0,
    favorUnification
  });
}

async function settleOffer(simulationId, offer, turn, aiStateIds) {
  // Prethodno spajanje u istoj fazi je moglo povuci ovu ponudu.
  if ((await findUnification(simulationId, offer.id))?.status !== 'pending') return;
  if (await answersAutomatically(offer.absorbedStateId, aiStateIds)) {
    const verdict = await decide(simulationId, offer);
    if (verdict.accept) await executeUnification(simulationId, offer);
    else await resolveUnification(offer.id, 'rejected', turn, `Odbijena: ${verdict.reason}`);
  } else if (offer.deadlineTurn <= turn) {
    await resolveUnification(offer.id, 'expired', turn, 'Ponuda istekla');
  }
}

async function applyUnificationTurn(simulationId) {
  const pending = await listPendingUnifications(simulationId);
  if (!pending.length) return;
  const turn = await findTurnNumber(simulationId);
  const aiStateIds = await listAiControlledStateIds(simulationId);
  for (const offer of pending) await withTransaction(() => settleOffer(simulationId, offer, turn, aiStateIds));
}

export { applyUnificationTurn };
