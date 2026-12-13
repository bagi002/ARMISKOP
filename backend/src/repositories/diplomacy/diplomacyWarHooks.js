import {
  ALLIANCE_CALL_DEADLINE,
  RELATION_DELTAS,
  REPUTATION_DELTAS,
  TREATY_KINDS
} from '../../../../shared/diplomacy/index.js';
import { all } from '../../config/database.js';
import { listWarParticipantRows } from '../simulationWarSharedRepository.js';
import { recallDiplomatsBetween } from '../embassy/embassyLifecycleRepository.js';
import { listDiplomacyStates } from './diplomacyAccessRepository.js';
import { adjustRelation, applyDiplomacyEvent, findTurnNumber } from './relationRepository.js';
import { endTreaty, listActiveTreaties } from './treatyRepository.js';
import { insertOffer } from './treatyOfferRepository.js';

// Rat i mir u diplomatiji (REQ-SW-362, REQ-SW-365, REQ-SW-367). Pozivaju ih repozitorijumi rata unutar
// njihove transakcije.
function ids(values) {
  return [...new Set((values ?? []).filter((value) => value !== null && value !== undefined).map(Number))];
}

async function recordHostility(simulationId, warId, aggressorIds, targetIds, turn) {
  for (const aggressor of aggressorIds) {
    for (const target of targetIds) {
      if (aggressor === target) continue;
      await recallDiplomatsBetween(simulationId, aggressor, target, turn);
      await applyDiplomacyEvent(simulationId, {
        turn, stateAId: aggressor, stateBId: target, kind: 'war_declared',
        relationDelta: RELATION_DELTAS.warDeclared, note: 'Rat', refKey: `war:${warId}:${aggressor}:${target}`
      });
    }
  }
}

// Pakt i savez sa napadnutom drzavom se krse (reputacija -25, odnos -5 sa svima); ostali sporazumi se raskidaju.
async function breakTreatiesOnWar(simulationId, aggressorIds, targetIds, turn) {
  const aggressors = new Set(aggressorIds);
  const targets = new Set(targetIds);
  let everyone = null;
  for (const treaty of await listActiveTreaties(simulationId)) {
    const aggressor = aggressors.has(treaty.stateAId) && targets.has(treaty.stateBId) ? treaty.stateAId
      : aggressors.has(treaty.stateBId) && targets.has(treaty.stateAId) ? treaty.stateBId : null;
    if (aggressor === null) continue;
    const target = aggressor === treaty.stateAId ? treaty.stateBId : treaty.stateAId;
    const label = TREATY_KINDS[treaty.kind].label;
    if (treaty.kind === 'non_aggression' || treaty.kind === 'alliance') {
      await endTreaty(treaty.id, 'broken', turn, 'war');
      const applied = await applyDiplomacyEvent(simulationId, {
        turn, stateAId: aggressor, stateBId: target, kind: 'treaty_broken',
        reputationDelta: REPUTATION_DELTAS.treatyBroken, note: `${label} prekrsen objavom rata`, refKey: `treaty_broken:${treaty.id}`
      });
      if (!applied) continue;
      everyone = everyone ?? (await listDiplomacyStates(simulationId));
      for (const state of everyone) {
        if (state.id !== aggressor) await adjustRelation(simulationId, aggressor, state.id, RELATION_DELTAS.pactBreakWithEveryone, turn);
      }
    } else {
      await endTreaty(treaty.id, 'cancelled', turn, 'war');
      await applyDiplomacyEvent(simulationId, {
        turn, stateAId: aggressor, stateBId: target, kind: 'treaty_ended', note: `${label} raskinut zbog rata`, refKey: `treaty_end:${treaty.id}`
      });
    }
  }
}

// Saveznici drzava koje su usle u rat (napadnuta strana pri objavi, joiner pri ulasku) koji nisu u ratu dobijaju
// poziv u rat sa rokom od 1 poteza. Strana poziva je strana pozivaoca. Preskace se saveznik koji je vec u ratu,
// koji je saveznik i ucesnika suprotne strane (kontradiktorno), koji je od istog pozivaoca za ovaj rat vec dobio poziv
// (bilo kog statusa) ili koji za ovaj rat vec ima otvoren poziv od drugog pozivaoca. Par (rat, pozivalac, primalac)
// je jedinstven, pa lanac ulazaka ne moze da se ponavlja.
async function createAllianceCalls(simulationId, warId, callerIds, participants, side, turn) {
  const inWar = new Set(participants.map((participant) => participant.stateId));
  const opposing = new Set(participants.filter((participant) => participant.side !== side).map((participant) => participant.stateId));
  const alliances = (await listActiveTreaties(simulationId)).filter((treaty) => treaty.kind === 'alliance');
  const alliesOf = (stateId) => alliances
    .filter((treaty) => treaty.stateAId === stateId || treaty.stateBId === stateId)
    .map((treaty) => (treaty.stateAId === stateId ? treaty.stateBId : treaty.stateAId));
  for (const caller of callerIds) {
    for (const ally of alliesOf(caller)) {
      if (inWar.has(ally) || alliesOf(ally).some((other) => opposing.has(other))) continue;
      const [called] = await all(
        `SELECT id FROM simulation_treaty_offers WHERE simulation_id = ? AND kind = 'alliance_call' AND war_id = ? AND to_state_id = ?
           AND (from_state_id = ? OR status = 'pending') LIMIT 1;`,
        [simulationId, Number(warId), ally, caller]
      );
      if (called) continue;
      await insertOffer(simulationId, {
        kind: 'alliance_call', fromStateId: caller, toStateId: ally, warId, terms: { side },
        createdTurn: turn, deadlineTurn: turn + ALLIANCE_CALL_DEADLINE
      });
      await applyDiplomacyEvent(simulationId, {
        turn, stateAId: caller, stateBId: ally, kind: 'alliance_call', note: 'Poziv saveznika u rat', refKey: `alliance_call:${warId}:${caller}:${ally}`
      });
    }
  }
}

async function listActiveParticipants(warId) {
  return (await listWarParticipantRows(warId))
    .filter((row) => row.status === 'active' && row.state_id !== null)
    .map((row) => ({ stateId: Number(row.state_id), side: row.side }));
}

async function recordWarDeclared(simulationId, warId, sideAIds, sideBIds) {
  const turn = await findTurnNumber(simulationId);
  const attackers = ids(sideAIds);
  const defenders = ids(sideBIds);
  await recordHostility(simulationId, warId, attackers, defenders, turn);
  await breakTreatiesOnWar(simulationId, attackers, defenders, turn);
  const participants = [...attackers.map((stateId) => ({ stateId, side: 'A' })), ...defenders.map((stateId) => ({ stateId, side: 'B' }))];
  await createAllianceCalls(simulationId, warId, defenders, participants, 'B', turn);
}

// side je strana na koju joiner ulazi; saveznici joinera se zovu na istu stranu (Issue #35).
async function recordWarJoined(simulationId, warId, joinerIds, opposingIds, side) {
  const turn = await findTurnNumber(simulationId);
  const joiners = ids(joinerIds);
  const opponents = ids(opposingIds);
  await recordHostility(simulationId, warId, joiners, opponents, turn);
  await breakTreatiesOnWar(simulationId, joiners, opponents, turn);
  if (side !== 'A' && side !== 'B') return;
  await createAllianceCalls(simulationId, warId, joiners, await listActiveParticipants(warId), side, turn);
}

// Mir (ne primirje): +20 izmedju drzava koje izlaze iz rata i aktivnih drzava protivnicke strane.
async function recordPeaceSigned(simulationId, agreementId, exitingRows, activeRows) {
  const turn = await findTurnNumber(simulationId);
  for (const exiting of exitingRows) {
    if (exiting.state_id === null) continue;
    for (const opponent of activeRows) {
      if (opponent.side === exiting.side || opponent.state_id === null) continue;
      const left = Number(exiting.state_id);
      const right = Number(opponent.state_id);
      await applyDiplomacyEvent(simulationId, {
        turn, stateAId: left, stateBId: right, kind: 'peace_signed', relationDelta: RELATION_DELTAS.peaceSigned,
        note: 'Mir', refKey: `peace:${agreementId}:${Math.min(left, right)}:${Math.max(left, right)}`
      });
    }
  }
}

export { recordPeaceSigned, recordWarDeclared, recordWarJoined };
