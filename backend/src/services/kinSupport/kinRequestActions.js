import { KIN_REQUEST_MILITARY_SHARE, KIN_REQUEST_STANCE_DELTA } from '../../../../shared/government/index.js';
import { STATE_BUDGET } from '../../../../shared/economy/index.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { loadPotBalances, transferBetweenPots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { joinWarParticipants } from '../../repositories/simulationWarParticipantRepository.js';
import { executeUprising } from '../simulationUprisingService.js';
import { declareStateWar } from '../government/declareWarService.js';
import { conflictError, validationError } from '../warErrors.js';
import { CIVIL_POTS } from './kinRequestContext.js';

// Provjera da je zahtjev izvodljiv prije ocjene; neizvodljiv zahtjev se ne salje i ne broji (REQ-SW-912).
function assertRequestPossible(world, state, kind, { targetStateId, war }) {
  if (state.requestedThisTurn.has(kind)) {
    throw conflictError('Isti zahtjev je ovoj državi već poslat u ovom potezu.', 'kin_request_repeated');
  }
  if (kind === 'uprising') {
    if (state.uprisingBlocker) throw conflictError(state.uprisingBlocker, 'kin_request_impossible');
    if (!state.uprisingTargets.some((target) => target.stateId === targetStateId)) {
      throw validationError('Izaberi državu u kojoj stvorena država može dići ustanak.', 'kin_request_target_invalid');
    }
  }
  if (kind === 'join_war' && !war) throw validationError('Izaberi svoj aktivni rat u koji ona još nije ušla.', 'kin_request_war_invalid');
  if (kind === 'declare_war') {
    const blocker = state.declareWar.blocker ?? state.declareWar.blockers.get(targetStateId);
    if (blocker) throw conflictError(blocker, 'kin_request_impossible');
    if (!state.declareWar.targets.has(targetStateId)) throw validationError('Izaberi državu kojoj se objavljuje rat.', 'kin_request_target_invalid');
  }
  if (kind === 'alliance' && state.hasAlliance) throw conflictError('Savez sa ovom državom već postoji.', 'kin_request_impossible');
  if (kind === 'alliance' && state.allianceBlocker) throw conflictError(state.allianceBlocker, 'kin_request_impossible');
  if (kind === 'military' && state.civilBalance <= 0) throw conflictError('Stvorena država nema civilnog novca za vojsku.', 'kin_request_impossible');
  if (kind === 'stance_hostile' || kind === 'stance_friendly') {
    const valid = world.states.some((entry) => entry.id === targetStateId)
      && targetStateId !== state.movement.id && targetStateId !== world.sponsor.id;
    if (!valid) throw validationError('Izaberi treću državu.', 'kin_request_target_invalid');
  }
}

async function shiftToMilitary(movementId) {
  const pots = (await loadPotBalances(movementId)) ?? {};
  let moved = 0;
  for (const key of CIVIL_POTS) {
    const amount = Math.floor(Math.max(0, Number(pots[key]) || 0) * KIN_REQUEST_MILITARY_SHARE);
    if (amount <= 0) continue;
    await transferBetweenPots(movementId, key, STATE_BUDGET.MILITARY, amount);
    moved += amount;
  }
  return moved;
}

// Izvrsenje prihvacenog zahtjeva u transakciji poziva; savez se nudi van nje (vidi kinRequestService).
async function executeKinRequest(world, state, kind, { targetStateId, war, targetName }) {
  const { simulationId, sponsor } = world;
  const movement = state.movement;
  if (kind === 'uprising') {
    const result = await executeUprising(simulationId, movement.id, targetStateId, { approvedByStateId: sponsor.id });
    return { warId: result.warId, note: `digla ustanak u državi ${targetName}` };
  }
  if (kind === 'join_war') {
    await joinWarParticipants(simulationId, war.warId, { participantIds: [movement.id], side: war.side, expectedVersion: null });
    return { warId: war.warId, note: `ušla u rat ${war.name}` };
  }
  if (kind === 'declare_war') {
    // Maticna drzava ne ulazi u rat; saveznike i KF mete zove postojeci tok objave (REQ-SW-933).
    const warId = await declareStateWar(simulationId, { stateId: movement.id, stateName: movement.name, targetId: targetStateId, targetName });
    return { warId, note: `objavila rat državi ${targetName}` };
  }
  if (kind === 'military') {
    const moved = await shiftToMilitary(movement.id);
    return { note: `prebacila ${Math.round(moved).toLocaleString('de-DE')} EUR u vojsku` };
  }
  if (kind === 'stance_hostile' || kind === 'stance_friendly') {
    const hostile = kind === 'stance_hostile';
    await applyDiplomacyEvent(simulationId, {
      turn: world.turnNumber, stateAId: movement.id, stateBId: targetStateId, kind: 'kin_stance',
      relationDelta: hostile ? -KIN_REQUEST_STANCE_DELTA : KIN_REQUEST_STANCE_DELTA,
      note: `${movement.name} ${hostile ? 'zahladjuje' : 'popravlja'} odnose po zahtjevu države ${sponsor.name}`
    });
    return { note: `${hostile ? 'zahladila' : 'popravila'} odnose sa državom ${targetName}` };
  }
  return { note: 'ponudila savez' };
}

export { assertRequestPossible, executeKinRequest };
