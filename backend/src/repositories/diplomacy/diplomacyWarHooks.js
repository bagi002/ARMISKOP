import {
  ALLIANCE_CALL_DEADLINE,
  RELATION_DELTAS,
  REPUTATION_DELTAS,
  TREATY_KINDS
} from '../../../../shared/diplomacy/index.js';
import { recallDiplomatsBetween } from '../embassy/embassyLifecycleRepository.js';
import { listDiplomacyStates } from './diplomacyAccessRepository.js';
import { adjustRelation, applyDiplomacyEvent, findTurnNumber } from './relationRepository.js';
import { endTreaty, listActiveTreaties } from './treatyRepository.js';
import { findPendingOfferBetween, insertOffer } from './treatyOfferRepository.js';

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

// Saveznici napadnute strane koji nisu u ratu dobijaju poziv u rat sa rokom od 1 poteza.
async function createAllianceCalls(simulationId, warId, defenderIds, participantIds, side, turn) {
  const inWar = new Set(participantIds);
  for (const treaty of await listActiveTreaties(simulationId)) {
    if (treaty.kind !== 'alliance') continue;
    for (const defender of defenderIds) {
      if (treaty.stateAId !== defender && treaty.stateBId !== defender) continue;
      const ally = treaty.stateAId === defender ? treaty.stateBId : treaty.stateAId;
      if (inWar.has(ally)) continue;
      const pending = await findPendingOfferBetween(simulationId, 'alliance_call', defender, ally);
      if (pending && pending.warId === Number(warId)) continue;
      await insertOffer(simulationId, {
        kind: 'alliance_call', fromStateId: defender, toStateId: ally, warId, terms: { side },
        createdTurn: turn, deadlineTurn: turn + ALLIANCE_CALL_DEADLINE
      });
      await applyDiplomacyEvent(simulationId, {
        turn, stateAId: defender, stateBId: ally, kind: 'alliance_call', note: 'Poziv saveznika u rat', refKey: `alliance_call:${warId}:${defender}:${ally}`
      });
    }
  }
}

async function recordWarDeclared(simulationId, warId, sideAIds, sideBIds) {
  const turn = await findTurnNumber(simulationId);
  const attackers = ids(sideAIds);
  const defenders = ids(sideBIds);
  await recordHostility(simulationId, warId, attackers, defenders, turn);
  await breakTreatiesOnWar(simulationId, attackers, defenders, turn);
  await createAllianceCalls(simulationId, warId, defenders, [...attackers, ...defenders], 'B', turn);
}

async function recordWarJoined(simulationId, warId, joinerIds, opposingIds) {
  const turn = await findTurnNumber(simulationId);
  const joiners = ids(joinerIds);
  const opponents = ids(opposingIds);
  await recordHostility(simulationId, warId, joiners, opponents, turn);
  await breakTreatiesOnWar(simulationId, joiners, opponents, turn);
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

export { breakTreatiesOnWar, recordPeaceSigned, recordWarDeclared, recordWarJoined };
