import {
  INDEPENDENCE_VOTE_KIND, JOIN_VOTE_KIND, VETO_SUBJECT, resolveVetoStatus, vetoCooldownTurns
} from '../../../../shared/confederation/index.js';
import { insertVeto, listSubjectVetoes, loadLastVetoTurns } from '../../repositories/confederation/confederationVetoRepository.js';
import { NEXT_TURN_MONTH_INCREMENT } from '../../repositories/simulationTurnMutationsRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { conflictError } from '../warErrors.js';

// Pravo veta clanica KF (REQ-SW-897): jednom u dvije godine (po kalendaru igre) republika obara jednu odluku KF.
// AI clanice veto biraju po pravilu iz shared/ (samo kada im odluka jako steti); igrac ga bira sam na odluci glasanja.
const cooldownTurns = () => vetoCooldownTurns(NEXT_TURN_MONTH_INCREMENT);

// Map memberId -> { available, availableFromTurn, lastVetoTurn }.
async function loadMemberVetoStatuses(simulationId, memberIds, turnNumber = null) {
  const turn = turnNumber ?? await findSimulationTurnNumber(simulationId);
  const lastTurns = await loadLastVetoTurns(simulationId, memberIds);
  return new Map(memberIds.map((id) => [id, resolveVetoStatus({
    lastVetoTurn: lastTurns.get(id) ?? null, turnNumber: turn, cooldownTurns: cooldownTurns()
  })]));
}

// tally: ishod glasanja sa ballots. settle=true trajno upisuje AI veto (trosi pravo); bez toga je procjena.
// subjectId je null kada odluka jos ne postoji (procjena prije zahtjeva).
async function applyConfederationVetoes(simulationId, tally, { kind, subjectId = null, settle = false, pickAi, applyTo }) {
  const nameOf = (stateId) => tally.ballots.find((ballot) => ballot.stateId === stateId)?.name ?? null;
  const vetoes = subjectId === null ? [] : await listSubjectVetoes(simulationId, kind, subjectId);
  const recorded = applyTo(tally, vetoes, nameOf);
  if (recorded !== tally) return recorded;
  const statuses = await loadMemberVetoStatuses(simulationId, tally.ballots.map((ballot) => ballot.stateId));
  const eligible = new Set([...statuses].filter(([, status]) => status.available).map(([id]) => id));
  const pick = pickAi(tally, eligible);
  if (!pick) return tally;
  if (settle && subjectId !== null) {
    await insertVeto({
      simulationId, memberStateId: pick.stateId, subjectKind: kind, subjectId, blocked: pick.blocked,
      turnNumber: await findSimulationTurnNumber(simulationId)
    });
  }
  return applyTo(tally, [...vetoes, { memberStateId: pick.stateId, blocked: pick.blocked }], nameOf);
}

const PLAYER_VETO_SUBJECTS = Object.freeze({
  [JOIN_VOTE_KIND]: (payload) => ({ kind: VETO_SUBJECT.JOIN, subjectId: Number(payload.joinDecisionId), blocked: 'yes' }),
  [INDEPENDENCE_VOTE_KIND]: (payload, blocked) => ({ kind: VETO_SUBJECT.INDEPENDENCE, subjectId: Number(payload.crisisId), blocked })
});

// Veto igraca na odluci glasanja (confederation_join_vote / independence_vote). blocked: kod nezavisnosti ishod
// glasanja koji se oboruje ('peaceful' | 'war'); tada vazi suprotan odgovor.
async function recordPlayerVeto(simulationId, decision, turnNumber, blocked = null) {
  const subjectOf = PLAYER_VETO_SUBJECTS[decision.kind];
  if (!subjectOf) throw conflictError('Veto se ne može upotrijebiti na ovoj odluci.', 'veto_not_applicable');
  if (decision.kind === INDEPENDENCE_VOTE_KIND && !['peaceful', 'war'].includes(blocked)) {
    throw conflictError('Veto na nezavisnost mora navesti ishod koji se obara: mirni razlaz ili rat.', 'veto_outcome_missing');
  }
  const status = (await loadMemberVetoStatuses(simulationId, [decision.stateId], turnNumber)).get(decision.stateId);
  if (!status.available) {
    throw conflictError(`Pravo veta je iskorišteno; ponovo je moguće od poteza ${status.availableFromTurn}.`, 'veto_cooldown');
  }
  const { kind, subjectId, blocked: blockedOutcome } = subjectOf(decision.payload, blocked);
  await insertVeto({ simulationId, memberStateId: decision.stateId, subjectKind: kind, subjectId, blocked: blockedOutcome, turnNumber });
  return `Veto republike ${decision.stateName ?? decision.stateId}: odluka konfederacije je oborena.`;
}

export { applyConfederationVetoes, loadMemberVetoStatuses, recordPlayerVeto };
