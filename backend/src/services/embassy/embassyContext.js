import { areStatesAtWar, listDiplomacyStates } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { loadConfederationEmbassyBlocker } from './embassyConfederationGuard.js';

async function loadEmbassyPair(simulationId, stateIdValue, hostIdValue) {
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const hostId = parsePositiveInteger(hostIdValue, 'ID drzave domacina');
  if (stateId === hostId) throw conflictError('Ambasada se gradi samo u drugoj drzavi.', 'embassy_same_state');
  const states = await listDiplomacyStates(simulationId);
  const sender = states.find((state) => state.id === stateId);
  const host = states.find((state) => state.id === hostId);
  if (!sender || !host) throw notFoundError('Drzava nije pronadjena u diplomatiji ove simulacije.', 'state_not_found');

  const confederationBlocker = await loadConfederationEmbassyBlocker(simulationId, stateId, hostId);
  if (confederationBlocker) {
    return { sender, host, blocker: confederationBlocker, blockerCode: 'embassy_confederation' };
  }
  if (await areStatesAtWar(simulationId, stateId, hostId)) {
    return {
      sender,
      host,
      blocker: 'U ratu ste: ambasada stoji, ali ne moze se ulagati niti slati diplomate.',
      blockerCode: 'embassy_at_war'
    };
  }
  return { sender, host, blocker: null, blockerCode: null };
}

export { loadEmbassyPair };
