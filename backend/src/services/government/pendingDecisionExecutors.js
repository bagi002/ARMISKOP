import { buildPeaceTerms, ceasefireMonths, describePeaceTerms } from '../../../../shared/government/index.js';
import { listActiveWarSides, listRegularStateIds } from '../../repositories/premier/premierWarRepository.js';
import { joinWarParticipants } from '../../repositories/simulationWarParticipantRepository.js';
import { insertSimulationWar } from '../../repositories/simulationWarRepository.js';
import { insertPeaceAgreementRecord } from '../../repositories/simulationWarPeaceRepository.js';
import { conflictError } from '../warErrors.js';
import { syncConfederationMemberWars } from '../confederation/confederationMemberWarSyncService.js';
import { listExitingMembers } from '../confederation/secessionPeaceService.js';
import { CABINET_DECISION_EXECUTORS } from './cabinetDecisionExecutors.js';
import { executeFederalTerritoryOffer } from '../../repositories/confederation/federalTerritoryOfferRepository.js';
import { executeConfederationBudgetRequest } from '../confederation/confederationBudgetRequestService.js';

// Izvrsioci odluka premijera (REQ-SW-419, REQ-SW-421); rade unutar transakcije odgovora na odluku.
// Objava rata: drzava odluke je strana A, meta strana B; pozivi saveznicima idu postojecim tokom rata.
async function executeDeclareWar(simulationId, decision) {
  const { targetId, targetName, stateName } = decision.payload;
  if (!(await listRegularStateIds(simulationId)).has(Number(targetId))) throw conflictError('Meta rata vise ne postoji.', 'war_target_missing');
  const atWar = (await listActiveWarSides(simulationId)).some((war) => (war.sides.A.includes(decision.stateId) && war.sides.B.includes(targetId))
    || (war.sides.B.includes(decision.stateId) && war.sides.A.includes(targetId)));
  if (atWar) throw conflictError('Drzave su vec u ratu.', 'already_at_war');
  const warId = await insertSimulationWar(simulationId, {
    name: `Rat ${stateName} - ${targetName}`,
    sideAName: stateName,
    sideBName: targetName,
    sideAParticipantIds: [decision.stateId],
    sideBParticipantIds: [Number(targetId)]
  });
  // REQ-SW-694: clanice KF ulaze (AI) / pending (igrac); declare tek u next-turn (nema nested tx).
  await syncConfederationMemberWars(simulationId, { warId, allowDeclare: false });
  return `Rat objavljen (rat #${warId}).`;
}

// Dobrovoljni ulazak u tudji rat (REQ-SW-444): drzava odluke ulazi na stranu prijatelja.
async function executeJoinWar(simulationId, decision) {
  const { warId, side, friendId } = decision.payload;
  const war = (await listActiveWarSides(simulationId)).find((entry) => entry.warId === Number(warId));
  if (!war || !war.sides[side]?.includes(Number(friendId))) throw conflictError('Prijatelj vise ne ratuje na toj strani.', 'join_war_stale');
  if (war.participants.some((entry) => entry.stateId === decision.stateId)) throw conflictError('Drzava vec ucestvuje u ovom ratu.', 'already_at_war');
  await joinWarParticipants(simulationId, Number(warId), { side, participantIds: [decision.stateId], expectedVersion: undefined });
  await syncConfederationMemberWars(simulationId, { warId: Number(warId), allowDeclare: false });
  return `Drzava je usla u rat "${war.name}".`;
}

const TERRITORIAL_PRINCIPLE = Object.freeze({ status_quo: 'status_quo_ante', keep_occupied: 'uti_possidetis' });

// Mir po sablonu (REQ-SW-438): drzava koja nudi izlazi iz rata; reparacije su danak od bruto prihoda.
// exitingAllies: clanice KF koje iz rata za nezavisnost izlaze zajedno sa njom (REQ-SW-763).
function buildPeacePayload(terms, from, to, names, exitingAllies = []) {
  if (!terms.secessionOutcome && (terms.template === 'ceasefire' || !TERRITORIAL_PRINCIPLE[terms.template])) {
    return {
      name: `Prekid vatre ${names}`, description: `Prekid vatre "status quo" na predlog premijera (${describePeaceTerms(terms)}).`,
      scope: 'ceasefire', signatoryParticipantIds: [from.id, to.id], exitingParticipantIds: [],
      ceasefireDurationMonths: ceasefireMonths(terms.ceasefireTurns), clauses: [], territorialPrinciple: null, occupationDecisions: [], expectedVersion: null
    };
  }
  // reparationsPayer: receiver = primalac placa (pobjednik trazi); inace salje placa (REQ-SW-548).
  const receiverPays = terms.reparationsPayer === 'receiver';
  const debtor = receiverPays ? to : from;
  const creditor = receiverPays ? from : to;
  const clauses = terms.reparationsPercent > 0 ? [{
    type: 'income_tribute', debtorParticipantId: debtor.id, creditorParticipantId: creditor.id,
    percent: Math.min(50, Math.max(1, Math.round(terms.reparationsPercent))), durationMonths: Math.min(240, Math.max(1, terms.reparationsTurns) * 3)
  }] : [];
  return {
    name: `Mir ${names}`, description: `Mir na predlog premijera: ${describePeaceTerms(terms)}.`,
    ...(terms.secessionOutcome ? { secessionOutcome: terms.secessionOutcome } : {}),
    scope: terms.secessionOutcome ? 'comprehensive' : 'partial',
    signatoryParticipantIds: [from.id, to.id], exitingParticipantIds: terms.secessionOutcome ? [] : [from.id, ...exitingAllies],
    ceasefireDurationMonths: null, clauses, territorialPrinciple: terms.secessionOutcome ? 'status_quo_ante' : TERRITORIAL_PRINCIPLE[terms.template], occupationDecisions: [], expectedVersion: null
  };
}

// Ponuda mira: decision.stateId je drzava kojoj je ponuda upucena; potpisnici su ucesnici obje drzave.
async function executePeaceOffer(simulationId, decision) {
  const { warId, fromStateId, fromStateName, ceasefireTurns } = decision.payload;
  const terms = decision.payload.terms ?? buildPeaceTerms(null, ceasefireTurns);
  const war = (await listActiveWarSides(simulationId)).find((entry) => entry.warId === Number(warId));
  const from = war?.participants.find((entry) => entry.stateId === Number(fromStateId));
  const to = war?.participants.find((entry) => entry.stateId === decision.stateId);
  if (!from || !to || from.side === to.side) throw conflictError('Rat vise nije aktivan izmedju ove dvije drzave.', 'peace_offer_stale');
  await insertPeaceAgreementRecord(simulationId, Number(warId), buildPeacePayload(terms, from, to, `${fromStateName} - ${decision.stateName}`, await listExitingMembers(simulationId, war, from)));
  return `Potpisano: ${describePeaceTerms(terms)}.`;
}

async function executeExileUprisingApproval(simulationId, decision) {
  const { executeUprising } = await import('../simulationUprisingService.js');
  const { movementStateId, targetStateId } = decision.payload;
  const result = await executeUprising(simulationId, movementStateId, targetStateId, { approvedByStateId: decision.stateId });
  return `Ustanak je odobren i pokrenut (rat #${result.warId}).`;
}

async function executeExileUnitFormation(simulationId, decision) {
  const { executeUnitFormationApproval } = await import('../exile/unitFormationApprovalService.js');
  return executeUnitFormationApproval(simulationId, decision);
}

const PENDING_DECISION_EXECUTORS = Object.freeze({
  exile_uprising_approval: executeExileUprisingApproval,
  exile_unit_formation: executeExileUnitFormation,
  declare_war: executeDeclareWar,
  join_war: executeJoinWar,
  peace_offer: executePeaceOffer,
  federal_territory_offer: executeFederalTerritoryOffer,
  // Budzetski zahtjev KF republici (REQ-SW-857): potvrda igraca/GM-a.
  confederation_budget_request: executeConfederationBudgetRequest,
  ...CABINET_DECISION_EXECUTORS
});

export { PENDING_DECISION_EXECUTORS, buildPeacePayload };
