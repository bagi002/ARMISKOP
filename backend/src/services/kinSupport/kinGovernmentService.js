import {
  EXILE_GOVERNMENT_MIN_FUND,
  SPONSORED_UPRISING_SHARE,
  resolveSponsoredUprisingCost
} from '../../../../shared/economy/index.js';
import { insertKinMovement, listKinMovements } from '../../repositories/nationality/kinMovementRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { mapStateNames } from '../../repositories/simulationPlayerRepository.js';
import { applyStateBudgetTransfer } from '../../repositories/simulationStateBudgetTransferRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { executeUprising, loadUprisingContext } from '../simulationUprisingService.js';
import { conflictError, validationError } from '../warErrors.js';
import { loadKinSituation, loadSponsor } from './kinSupportContext.js';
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

async function createMovement(simulationId, sponsor, nameValue, foundBlocker, hostStateId = null) {
  if (foundBlocker) throw conflictError(foundBlocker, 'movement_not_allowed');
  const name = String(nameValue ?? '').trim();
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw validationError(`Naziv vlade u egzilu mora imati 1-${MAX_NAME_LENGTH} znakova.`, 'invalid_movement_name');
  }
  const taken = [...(await mapStateNames(simulationId)).values()].some((used) => used.toLowerCase() === name.toLowerCase());
  if (taken) throw conflictError(`Drzava "${name}" vec postoji.`, 'state_name_taken');
  return insertKinMovement(simulationId, {
    name,
    nationalityId: sponsor.nationalityId,
    sponsor,
    turnNumber: await findSimulationTurnNumber(simulationId),
    hostStateId
  });
}

async function payMovement(simulationId, sponsor, movement, amount) {
  await applyStateBudgetTransfer(simulationId, { fromStateId: sponsor.id, toStateId: movement.id, amount, mode: 'grant' });
}

async function foundExileGovernment(simulationIdValue, stateIdValue, payload) {
  const amount = readAmount(payload?.amount, EXILE_GOVERNMENT_MIN_FUND);
  const hostStateId = parsePositiveInteger(payload?.hostStateId, 'Drzava dijaspore');
  return inWriteTransaction(simulationIdValue, stateIdValue, async (simulationId, sponsor) => {
    const { foreignCities, foundBlocker } = await loadKinSituation(simulationId, sponsor);
    const host = assertHostCandidate(await listHostCandidates(simulationId, sponsor, foreignCities), hostStateId);
    if (!host) {
      throw validationError(
        'Izaberi drzavu u kojoj zivi tvoja nacionalnost, a koja nije tvoja titularna nacija.',
        'host_state_invalid'
      );
    }
    const movement = await createMovement(simulationId, sponsor, payload?.name, foundBlocker, host.stateId);
    await payMovement(simulationId, sponsor, movement, amount);
    return { movementStateId: movement.id, hostStateId: host.stateId };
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

// Ustanak koji placa sponzor: postojeca vlada u egzilu ili nova, nastala u istoj transakciji.
async function launchSponsoredUprising(simulationIdValue, stateIdValue, payload) {
  const targetStateId = parsePositiveInteger(payload?.targetStateId, 'Ciljna drzava');
  return inWriteTransaction(simulationIdValue, stateIdValue, async (simulationId, sponsor) => {
    const { activeMovement, foundBlocker } = await loadKinSituation(simulationId, sponsor);
    const movement = activeMovement ?? await createMovement(simulationId, sponsor, payload?.name, foundBlocker);
    const options = { baseShare: SPONSORED_UPRISING_SHARE };
    const target = (await loadUprisingContext(simulationId, movement.id, options))
      .targets.find((entry) => entry.stateId === targetStateId);
    if (!target) throw validationError('Izabrana drzava nema grad u kojem je tvoja nacionalnost vecina.', 'uprising_target_invalid');
    const cost = resolveSponsoredUprisingCost(target.cities);
    await payMovement(simulationId, sponsor, movement, cost);
    return { movementStateId: movement.id, cost, ...(await executeUprising(simulationId, movement.id, targetStateId, options)) };
  });
}

export { foundExileGovernment, fundExileGovernment, launchSponsoredUprising };
