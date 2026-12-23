import { REPUTATION_START, relationKey } from '../../../../shared/diplomacy/index.js';
import { all } from '../../config/database.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { listDiplomacyStates } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { loadReputationMap } from '../../repositories/diplomacy/reputationRepository.js';
import { findTreaty, listActiveTreaties } from '../../repositories/diplomacy/treatyRepository.js';
import { listPendingOffers } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { listWarParticipantRows } from '../../repositories/simulationWarSharedRepository.js';

// Posljedice objave rata (REQ-SW-1392) citaju se iz razlike stanja prije i poslije stvarnog upisa rata, pa nemaju
// svoja pravila koja bi mogla odstupiti od obracuna.
async function captureDiplomacy(simulationId) {
  const [relations, reputations, treaties, states] = await Promise.all([
    listRelationRows(simulationId), loadReputationMap(simulationId), listActiveTreaties(simulationId), listDiplomacyStates(simulationId)
  ]);
  const [{ last_id: lastEventId }] = await all(
    'SELECT COALESCE(MAX(id), 0) AS last_id FROM simulation_relation_events WHERE simulation_id = ?;', [simulationId]
  );
  return {
    relations: new Map(relations.map((row) => [relationKey(row.stateAId, row.stateBId), row.value])),
    reputations,
    treaties,
    names: new Map(states.map((state) => [state.id, state.name])),
    lastEventId: Number(lastEventId)
  };
}

function diffRelations(before, after, attackerIds, enemyIds) {
  const enemies = new Set(enemyIds);
  const changes = attackerIds.flatMap((stateId) => [...after.names.keys()].filter((otherId) => otherId !== stateId).map((otherId) => {
    const key = relationKey(stateId, otherId);
    return {
      stateId, stateName: after.names.get(stateId), otherId, otherName: after.names.get(otherId),
      before: before.relations.get(key) ?? 0, after: after.relations.get(key) ?? 0
    };
  })).filter((entry) => entry.after !== entry.before);
  return { relations: changes.filter((entry) => enemies.has(entry.otherId)), otherRelations: changes.filter((entry) => !enemies.has(entry.otherId)) };
}

async function listEndedTreaties(before, after) {
  const active = new Set(after.treaties.map((treaty) => treaty.id));
  const ended = [];
  for (const treaty of before.treaties.filter((entry) => !active.has(entry.id))) {
    const { status } = await findTreaty(before.simulationId, treaty.id);
    ended.push({
      id: treaty.id, kind: treaty.kind, endTurn: treaty.endTurn, isBroken: status === 'broken',
      parties: [treaty.stateAId, treaty.stateBId].map((stateId) => ({ stateId, name: before.names.get(stateId) ?? null }))
    });
  }
  return ended;
}

async function listDiplomatRecalls(simulationId, lastEventId, names) {
  const rows = await all(
    "SELECT state_a_id, state_b_id, note FROM simulation_relation_events WHERE simulation_id = ? AND id > ? AND kind = 'diplomat_recalled' ORDER BY id;",
    [simulationId, lastEventId]
  );
  return rows.map((row) => ({ fromName: names.get(Number(row.state_a_id)), hostName: names.get(Number(row.state_b_id)), engineerName: String(row.note).split(':')[0] }));
}

// Clanice konfederacije koja je u ratu: o ulasku odlucuju tek u obradi poteza (REQ-SW-694).
async function listUndecidedMembers(simulationId, participants, names) {
  const members = await loadConfederationMembers(simulationId);
  const inWar = new Set(participants.map((entry) => entry.stateId));
  return participants.flatMap((entry) => (members.get(entry.stateId) ?? [])
    .filter((memberId) => !inWar.has(memberId) && names.has(memberId))
    .map((memberId) => ({ stateId: memberId, name: names.get(memberId), side: entry.side, confederationName: names.get(entry.stateId) })));
}

async function collectConsequences(simulationId, warId, before, { sideAParticipantIds: attackerIds, sideBParticipantIds: defenderIds }) {
  const after = await captureDiplomacy(simulationId);
  const participants = (await listWarParticipantRows(warId))
    .map((row) => ({ stateId: Number(row.state_id), name: row.state_name_snapshot, side: row.side }));
  const chosen = new Set([...attackerIds, ...defenderIds]);
  return {
    ...diffRelations(before, after, attackerIds, participants.filter((entry) => entry.side === 'B').map((entry) => entry.stateId)),
    reputation: attackerIds.map((stateId) => ({
      stateId, name: after.names.get(stateId),
      before: before.reputations.get(stateId) ?? REPUTATION_START, after: after.reputations.get(stateId) ?? REPUTATION_START
    })).filter((entry) => entry.before !== entry.after),
    treaties: await listEndedTreaties({ ...before, simulationId }, after),
    joined: participants.filter((entry) => !chosen.has(entry.stateId)),
    calls: (await listPendingOffers(simulationId)).filter((offer) => offer.kind === 'alliance_call' && offer.warId === Number(warId)).map((offer) => ({
      stateId: offer.toStateId, name: after.names.get(offer.toStateId), callerName: after.names.get(offer.fromStateId),
      side: offer.terms?.side ?? 'B', deadlineTurn: offer.deadlineTurn
    })),
    undecidedMembers: await listUndecidedMembers(simulationId, participants, after.names),
    diplomats: await listDiplomatRecalls(simulationId, before.lastEventId, after.names)
  };
}

export { captureDiplomacy, collectConsequences };
