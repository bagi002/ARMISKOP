import { findMandateOption } from '../../../../shared/government/index.js';
import { isInformationDecision } from '../../../../shared/government/informationDecisions.js';
import { jointDecisionKey } from '../../../../shared/government/jointDecisions.js';
import { describeNegotiationActions } from '../../../../shared/peace/negotiationPolicy.js';
import { TASK_URGENCY, formatMoney, resolveDeadlineUrgency } from '../../../../shared/turnTasks/turnTaskPolicy.js';
import { all } from '../../config/database.js';
import { listOpenNegotiations } from '../../repositories/peace/peaceNegotiationRepository.js';
import { listNegotiations } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { listActiveUnMembershipRows } from '../../repositories/simulationUnSharedRepository.js';

// Stavke koje cekaju odgovor igraca (REQ-SW-1401). deadlineTurn je posljednji potez u kojem odgovor jos vazi, po istom
// pravilu po kojem obracun zatvara stavku: odluke i nabavka vaze i u potezu roka, a diplomatske ponude do poteza prije roka.
const placeholders = (ids) => ids.map(() => '?').join(', ');

async function negotiationTasks({ simulationId, stateIds, turnNumber }) {
  const open = (await Promise.all(stateIds.map((stateId) => listNegotiations(simulationId, { stateId, statuses: ['offered'] })))).flat();
  // Ponude sa tendera biraju se na kartici Tenderi; tender bez izbora se dodjeljuje sam.
  return open.filter((entry) => entry.origin !== 'tender').map((entry) => {
    const prices = entry.variants.map((variant) => Number(variant.totalValue)).filter(Number.isFinite);
    const quantity = Number(entry.variants[0]?.quantity ?? entry.quantity);
    return {
      key: `negotiation:${entry.id}`, source: 'negotiation', urgency: resolveDeadlineUrgency(entry.expiresTurn, turnNumber),
      title: `Ponuda: ${entry.productName}, ${quantity.toLocaleString('sr-RS')} kom`,
      detail: [prices.length ? `${prices.length > 1 ? 'od ' : ''}${formatMoney(Math.min(...prices))}` : null, entry.companyName].filter(Boolean).join(' · '),
      deadlineTurn: entry.expiresTurn, stateId: entry.stateId, target: { type: 'negotiation', id: entry.id }
    };
  });
}

// Zahtjevi republika se rjesavaju jednim slanjem (REQ-SW-1403), pa su jedna stavka i u broju.
function groupOf(decision) {
  const jointKey = jointDecisionKey(decision);
  if (jointKey) return { groupKey: `decision:${jointKey}`, groupTitle: 'Zahtjevi republika', isJoint: true, memberName: decision.payload?.memberName ?? null };
  return { groupKey: `decision:${decision.stateId}:${decision.kind}`, groupTitle: findMandateOption(decision.optionKey)?.label ?? 'Odluke iste vrste' };
}

async function decisionTasks({ decisions, turnNumber }) {
  return decisions.map((decision) => ({
    key: `decision:${decision.id}`, source: 'decision', info: isInformationDecision(decision.kind),
    urgency: isInformationDecision(decision.kind) ? TASK_URGENCY.WAITING : resolveDeadlineUrgency(decision.expiresTurn, turnNumber),
    title: decision.summary || decision.kind, detail: '', deadlineTurn: decision.expiresTurn, stateId: decision.stateId,
    target: { type: 'decision', id: decision.id },
    ...groupOf(decision)
  }));
}

async function offerTasks({ incomingMail, turnNumber }) {
  return incomingMail.map((offer) => ({
    key: `offer:${offer.id}`, source: 'offer', urgency: resolveDeadlineUrgency(offer.deadlineTurn - 1, turnNumber),
    title: `${offer.title} · ${offer.fromName}`, detail: offer.summary ?? '', deadlineTurn: offer.deadlineTurn - 1, stateId: offer.toStateId,
    target: { type: offer.type, id: offer.unificationId ?? offer.offerId }
  }));
}

async function proposalTasks({ proposals, playerId, players }) {
  return proposals.map((proposal) => ({
    key: `proposal:${proposal.id}`, source: 'proposal', urgency: TASK_URGENCY.WAITING, title: proposal.summary,
    detail: players.has(proposal.proposerPlayerId) && proposal.proposerPlayerId !== playerId ? `predlaže ${players.get(proposal.proposerPlayerId)}` : '',
    deadlineTurn: null, stateId: null, target: { type: 'proposal', id: proposal.id }
  }));
}

async function peaceTasks({ simulationId, playerId }) {
  const open = (await listOpenNegotiations(simulationId)).filter((negotiation) => describeNegotiationActions(negotiation, playerId).awaitingMe);
  if (!open.length) return [];
  const rows = await all(`SELECT id, name FROM simulation_wars WHERE id IN (${placeholders(open)});`, open.map((negotiation) => negotiation.warId));
  const names = new Map(rows.map((row) => [Number(row.id), row.name]));
  return open.map((negotiation) => ({
    key: `peace:${negotiation.id}`, source: 'peace', urgency: TASK_URGENCY.WAITING, title: `Ponuda mira: ${names.get(negotiation.warId) ?? 'rat'}`,
    detail: 'Druga strana čeka tvoj odgovor', deadlineTurn: null, stateId: null, target: { type: 'peace', id: negotiation.warId }
  }));
}

async function unVoteTasks({ simulationId, stateIds }) {
  const members = (await listActiveUnMembershipRows(simulationId)).map((row) => Number(row.state_id)).filter((id) => stateIds.includes(id));
  if (!members.length) return [];
  const rows = await all(
    `SELECT r.id, r.resolution_number, r.title,
       (SELECT COUNT(DISTINCT v.voter_state_id) FROM simulation_un_resolution_votes v
         WHERE v.resolution_id = r.id AND v.vote IN ('yes', 'no') AND v.voter_state_id IN (${placeholders(members)})) AS voted
     FROM simulation_un_resolutions r WHERE r.simulation_id = ? AND r.status = 'pending' ORDER BY r.resolution_number;`,
    [...members, simulationId]
  );
  return rows.filter((row) => Number(row.voted) < members.length).map((row) => ({
    key: `un_vote:${row.id}`, source: 'un_vote', urgency: TASK_URGENCY.WAITING, title: `#${row.resolution_number} · ${row.title}`,
    detail: 'UN čeka tvoj glas', deadlineTurn: null, stateId: members.length === 1 ? members[0] : null, target: { type: 'un_vote', id: Number(row.id) }
  }));
}

export { decisionTasks, negotiationTasks, offerTasks, peaceTasks, proposalTasks, unVoteTasks };
