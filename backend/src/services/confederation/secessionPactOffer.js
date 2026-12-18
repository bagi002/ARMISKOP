import { SECESSION_COALITION } from '../../../../shared/confederation/index.js';
import { findConfederationMembership } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { listSecessionPactPartnerIds, pactRefPrefix } from '../../repositories/confederation/secessionCoalitionRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import {
  insertPendingDecision, listDecisionsByKindSince, listOpenDecisionsByKind
} from '../../repositories/government/pendingDecisionRepository.js';
import { resolvePendingExpiry } from '../../../../shared/government/index.js';
import { conflictError } from '../warErrors.js';

// Dogovor republika o zajednickom izlasku (Issue #371): AI republika ga sama sklapa samo sa AI republikom.
// Republici koju vodi igrac dogovor stize kao ponuda (odluka secession_pact_offer) i nastaje tek kad je igrac prihvati.
// Bez pendingDecisionService (kruzni import izvrsilaca).

function pactKey(confederationId, left, right) {
  return `${pactRefPrefix(confederationId)}${Math.min(left, right)}:${Math.max(left, right)}`;
}

function pactNote(confederationName) {
  return `Dogovor o zajednickom izlasku iz konfederacije ${confederationName ?? ''}`.trim();
}

// action: { confederationId, confederationName, republicId, republicName }; ally: { stateId, name } (republika igraca).
// Vraca id nove ponude ili null (ponuda vec ceka, dogovor vec postoji ili je ponuda nedavno odbijena/istekla).
async function offerSecessionPactToPlayer(simulationId, action, ally, turnNumber) {
  const kind = SECESSION_COALITION.offerKind;
  const playerStateId = Number(ally.stateId);
  const republicId = Number(action.republicId);
  if ((await listSecessionPactPartnerIds(simulationId, action.confederationId, playerStateId)).has(republicId)) return null;
  const since = Number(turnNumber) - SECESSION_COALITION.offerCooldownTurns;
  const recent = await listDecisionsByKindSince(simulationId, kind, Math.max(0, since));
  if (recent.some((entry) => entry.stateId === playerStateId && Number(entry.payload.republicId) === republicId)) return null;
  const open = await listOpenDecisionsByKind(simulationId, kind);
  if (open.some((entry) => entry.stateId === playerStateId && Number(entry.payload.republicId) === republicId)) return null;
  const payload = {
    republicId, republicName: action.republicName, confederationId: Number(action.confederationId),
    confederationName: action.confederationName
  };
  return insertPendingDecision({
    simulationId, stateId: playerStateId, post: 'foreign', optionKey: 'foreign.consent', kind, payload,
    summary: `${action.republicName} predlaze dogovor o zajednickom izlasku iz konfederacije ${action.confederationName}: prva koja proglasi nezavisnost racuna na podrsku druge.`,
    createdTurn: turnNumber, expiresTurn: resolvePendingExpiry(turnNumber)
  });
}

// decision.stateId je republika igraca; dogovor nastaje samo prihvatanjem.
async function executeSecessionPactOffer(simulationId, decision, turnNumber) {
  const { republicId, republicName, confederationId, confederationName } = decision.payload;
  const own = await findConfederationMembership(simulationId, decision.stateId);
  const other = await findConfederationMembership(simulationId, Number(republicId));
  if (!own || !other || own.confederationId !== Number(confederationId) || other.confederationId !== Number(confederationId)) {
    throw conflictError('Republike vise nisu clanice iste konfederacije.', 'secession_pact_members');
  }
  await applyDiplomacyEvent(simulationId, {
    stateAId: Number(republicId), stateBId: decision.stateId, kind: 'secession_pact', relationDelta: SECESSION_COALITION.pactRelation,
    note: pactNote(confederationName), refKey: pactKey(confederationId, Number(republicId), decision.stateId), turn: turnNumber
  });
  return `Dogovor o zajednickom izlasku iz konfederacije ${confederationName} sa ${republicName} je prihvacen.`;
}

export { executeSecessionPactOffer, offerSecessionPactToPlayer, pactKey, pactNote };
