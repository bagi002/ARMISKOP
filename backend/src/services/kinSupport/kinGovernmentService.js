import {
  EXILE_GOVERNMENT_MIN_FUND,
  SPONSORED_UPRISING_SHARE,
  resolveSponsoredUprisingCost
} from '../../../../shared/economy/index.js';
import { decideSponsorUprisingRequest, readExileControl } from '../../../../shared/government/index.js';
import { applyExileControl } from './kinControlService.js';
import { insertKinMovement, listKinMovements } from '../../repositories/nationality/kinMovementRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { mapStateNames } from '../../repositories/simulationPlayerRepository.js';
import { applyStateBudgetTransfer } from '../../repositories/simulationStateBudgetTransferRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { executeUprising, loadUprisingContext } from '../simulationUprisingService.js';
import { conflictError, validationError } from '../warErrors.js';
import { loadKinSituation, loadSponsor, resolveHostBlocker } from './kinSupportContext.js';
import { assertHostCandidate, listHostCandidates } from './kinHostCandidates.js';

const MAX_NAME_LENGTH = 80;

async function inWriteTransaction(simulationIdValue, stateIdValue, action) {
  const { id } = await loadEconomySimulation(simulationIdValue);
  return runExclusive(() => withTransaction(async () => action(id, await loadSponsor(id, stateIdValue))));
}

function readAmount(value, minimum = 0) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount < minimum) {
    const rule = minimum > 0 ? `najmanje ${minimum} EUR` : 'veci od 0';
    throw validationError(`Iznos mora biti ${rule}.`, 'invalid_amount');
  }
  return amount;
}

// control: 'ai' (pokret vodi AI) ili 'player' (igrac prelazi na pokret, sponzor na AI) - REQ-SW-706.
async function createMovement(simulationId, sponsor, nameValue, foundBlocker, hostStateId = null, control = 'ai') {
  if (foundBlocker) throw conflictError(foundBlocker, 'movement_not_allowed');
  const name = String(nameValue ?? '').trim();
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw validationError(`Naziv vlade u egzilu mora imati 1-${MAX_NAME_LENGTH} znakova.`, 'invalid_movement_name');
  }
  const taken = [...(await mapStateNames(simulationId)).values()].some((used) => used.toLowerCase() === name.toLowerCase());
  if (taken) throw conflictError(`Drzava "${name}" vec postoji.`, 'state_name_taken');
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const movement = await insertKinMovement(simulationId, {
    name, nationalityId: sponsor.nationalityId, sponsor, turnNumber, hostStateId, playerId: null
  });
  return { ...movement, ...(await applyExileControl(simulationId, { sponsor, movement, control: readExileControl(control), turnNumber })) };
}

async function payMovement(simulationId, sponsor, movement, amount) {
  await applyStateBudgetTransfer(simulationId, { fromStateId: sponsor.id, toStateId: movement.id, amount, mode: 'grant' });
}

async function foundExileGovernment(simulationIdValue, stateIdValue, payload) {
  const amount = readAmount(payload?.amount, EXILE_GOVERNMENT_MIN_FUND);
  const hostStateId = parsePositiveInteger(payload?.hostStateId, 'Drzava dijaspore');
  return inWriteTransaction(simulationIdValue, stateIdValue, async (simulationId, sponsor) => {
    const situation = await loadKinSituation(simulationId, sponsor);
    const { foreignCities } = situation;
    const host = assertHostCandidate(await listHostCandidates(simulationId, sponsor, foreignCities), hostStateId);
    if (!host) {
      throw validationError(
        'Izaberi drzavu u kojoj zivi tvoja nacionalnost, a koja nije tvoja titularna nacija.',
        'host_state_invalid'
      );
    }
    const movement = await createMovement(simulationId, sponsor, payload?.name, resolveHostBlocker(situation, host.stateId), host.stateId, payload?.control);
    await payMovement(simulationId, sponsor, movement, amount);
    return { movementStateId: movement.id, hostStateId: host.stateId, control: movement.control };
  });
}

async function fundExileGovernment(simulationIdValue, stateIdValue, payload) {
  const amount = readAmount(payload?.amount);
  const movementId = parsePositiveInteger(payload?.movementStateId, 'Vlada u egzilu');
  return inWriteTransaction(simulationIdValue, stateIdValue, async (simulationId, sponsor) => {
    const movement = (await listKinMovements(simulationId, sponsor.id)).find((entry) => entry.id === movementId);
    if (!movement) throw conflictError('Ovu vladu nije osnovala tvoja drzava.', 'movement_not_sponsored');
    await payMovement(simulationId, sponsor, movement, amount);
    return { movementStateId: movement.id };
  });
}

// Postojeca vlada u egzilu ocjenjuje zahtjev sponzora (REQ-SW-702); odbijanje ne mijenja nista.
async function assertMovementAccepts(simulationId, sponsor, movement, targetStateId) {
  const points = await loadLatestArmyPoints(simulationId);
  const [low, high] = [Math.min(sponsor.id, movement.id), Math.max(sponsor.id, movement.id)];
  const relation = (await listRelationRows(simulationId)).find((row) => row.stateAId === low && row.stateBId === high)?.value ?? 0;
  const decision = decideSponsorUprisingRequest({
    movementPoints: points.get(movement.id) ?? 0, targetPoints: points.get(targetStateId) ?? 0, relation
  });
  if (!decision.accepted) throw conflictError(decision.reason, 'movement_refused');
}

// Ustanak koji placa sponzor: postojeca vlada u egzilu (moze odbiti) ili nova, nastala u istoj transakciji,
// cija je jurisdikcija ciljna drzava (REQ-SW-697).
// internal.baseShare: samo AI potjera form_state (REQ-SW-705); HTTP tijelo ne smije mijenjati prag (uvijek 50%).
async function launchSponsoredUprising(simulationIdValue, stateIdValue, payload, internal = {}) {
  const targetStateId = parsePositiveInteger(payload?.targetStateId, 'Ciljna drzava');
  const baseShare = Number(internal?.baseShare);
  const options = {
    baseShare: Number.isFinite(baseShare) && baseShare > 0 && baseShare <= 1
      ? baseShare
      : SPONSORED_UPRISING_SHARE
  };
  return inWriteTransaction(simulationIdValue, stateIdValue, async (simulationId, sponsor) => {
    // Ustanak vodi vlada u egzilu sa jurisdikcijom nad ciljnom drzavom; bez nje nastaje nova (Issue #272).
    const situation = await loadKinSituation(simulationId, sponsor);
    const existing = situation.movementByHost.get(targetStateId) ?? null;
    if (existing) await assertMovementAccepts(simulationId, sponsor, existing, targetStateId);
    const movement = existing
      ?? await createMovement(simulationId, sponsor, payload?.name, resolveHostBlocker(situation, targetStateId), targetStateId, payload?.control);
    const target = (await loadUprisingContext(simulationId, movement.id, options))
      .targets.find((entry) => entry.stateId === targetStateId);
    if (!target) throw validationError('Izabrana drzava nema grad u kojem je tvoja nacionalnost vecina.', 'uprising_target_invalid');
    const cost = resolveSponsoredUprisingCost(target.cities);
    await payMovement(simulationId, sponsor, movement, cost);
    return { movementStateId: movement.id, cost, ...(await executeUprising(simulationId, movement.id, targetStateId, { ...options, approvedByStateId: sponsor.id })) };
  });
}

export { foundExileGovernment, fundExileGovernment, launchSponsoredUprising };
