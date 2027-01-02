import {
  RESTRICTED_OFFER_KINDS,
  describeDiplomacyStanding,
  isConfederationPair,
  resolveOfferDenial
} from '../../../../shared/diplomacy/index.js';
import { loadDiplomacyStandings } from '../../repositories/diplomacy/diplomacyStandingRepository.js';
import { conflictError } from '../warErrors.js';

// Ogranicenja sporazuma (REQ-SW-908 / REQ-SW-910, Issue #393): vlada koja jos nije stupila na scenu sklapa
// sporazume samo sa maticnom drzavom; clanica KF samo u granici autonomije u spoljnim poslovima, a sa svojom KF
// nikako (REQ-SW-1540).
async function loadDiplomacyRestrictions(simulationId) {
  const standings = await loadDiplomacyStandings(simulationId);
  const denial = (kind, fromStateId, toStateId) => resolveOfferDenial(
    kind, standings.get(Number(fromStateId)), standings.get(Number(toStateId))
  );
  return { standings, denial };
}

async function assertOfferAllowed(simulationId, kind, fromStateId, toStateId) {
  const reason = (await loadDiplomacyRestrictions(simulationId)).denial(kind, fromStateId, toStateId);
  if (reason) throw conflictError(reason, 'diplomacy_restricted');
}

// Za karticu Odnosi: { summary, denials: { [drugaDrzava]: { [vrsta]: razlog } }, internalStateIds } za drzavu stateId.
// internalStateIds = njena konfederacija ili njene clanice: njima se sporazum ne nudi (REQ-SW-1542).
async function loadStateDiplomacyLimits(simulationId, stateId) {
  const { standings, denial } = await loadDiplomacyRestrictions(simulationId);
  const self = standings.get(Number(stateId));
  if (!self) return { summary: null, denials: {}, internalStateIds: [] };
  const denials = {};
  for (const otherId of standings.keys()) {
    if (otherId === self.stateId) continue;
    const reasons = Object.fromEntries(RESTRICTED_OFFER_KINDS
      .map((kind) => [kind, denial(kind, self.stateId, otherId)])
      .filter(([, reason]) => reason));
    if (Object.keys(reasons).length) denials[otherId] = reasons;
  }
  const internalStateIds = [...standings.values()].filter((other) => isConfederationPair(self, other)).map((other) => other.stateId);
  return { summary: describeDiplomacyStanding(self), denials, internalStateIds };
}

export { assertOfferAllowed, loadDiplomacyRestrictions, loadStateDiplomacyLimits };
