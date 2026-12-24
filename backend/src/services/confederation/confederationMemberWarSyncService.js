import { resolveMemberWarJoin } from '../../../../shared/confederation/index.js';
import { normalizeMandateParams, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { listConfederations } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findCrisisByWarId } from '../../repositories/confederation/independenceCrisisRepository.js';
import {
  insertPendingDecision,
  listOpenDecisionsByKind
} from '../../repositories/government/pendingDecisionRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { joinWarParticipants } from '../../repositories/simulationWarParticipantRepository.js';
import { isAiControlledState } from '../multiplayer/aiStateControl.js';
import { planRightsDemand } from './aiRightsDemandService.js';
import { declareIndependence } from './independenceDeclareService.js';
import { loadSecessionMoment } from './secessionOpportunityService.js';

// Ulazak clanica u rat KF po stavu (REQ-SW-694). AI: join/declare odmah; igrac: pending join_war.

async function resolveWarKind(simulationId, war, confederationStateId) {
  const crisis = await findCrisisByWarId(simulationId, war.warId);
  if (crisis && Number(crisis.confederationStateId) === Number(confederationStateId)) {
    return { warKind: 'civil', rebelId: Number(crisis.republicStateId) };
  }
  return { warKind: 'external', rebelId: null };
}

function sideOf(war, stateId) {
  if (war.sides.A.includes(Number(stateId))) return 'A';
  if (war.sides.B.includes(Number(stateId))) return 'B';
  return null;
}

async function ensurePlayerJoinPending({
  simulationId, member, war, side, confederationStateId, confederationName, turnNumber, openJoin
}) {
  const already = openJoin.find((decision) => (
    decision.stateId === member.stateId
    && Number(decision.payload?.warId) === Number(war.warId)
  ));
  if (already) return { action: 'pending', reason: 'Ulazak u rat već čeka potvrdu.' };
  await insertPendingDecision({
    simulationId,
    stateId: member.stateId,
    post: 'premier',
    optionKey: 'premier.war',
    kind: 'join_war',
    payload: {
      warId: war.warId,
      side,
      friendId: confederationStateId,
      friendName: confederationName,
      stateName: member.name,
      reason: 'confederation_member_sync'
    },
    summary: `${member.name}: ulazak u rat "${war.name}" na strani ${confederationName} (članica KF).`,
    createdTurn: turnNumber,
    expiresTurn: resolvePendingExpiry(turnNumber)
  });
  return { action: 'pending', reason: 'Igrač-članica dobija potvrdu ulaska u rat.' };
}

async function applyMemberDecision({
  simulationId, member, decision, war, side, confederationStateId, confederationName,
  turnNumber, openJoin, allowDeclare
}) {
  if (decision.action === 'skip') {
    return { stateId: member.stateId, ...decision };
  }
  if (war.participants.some((entry) => Number(entry.stateId) === Number(member.stateId))) {
    return { stateId: member.stateId, action: 'skip', reason: 'Članica je već učesnik rata.' };
  }
  const ai = await isAiControlledState(simulationId, member.stateId);

  if (decision.action === 'declare_independence') {
    if (!allowDeclare) {
      return { stateId: member.stateId, action: 'deferred', reason: 'Proglašavanje nezavisnosti u fazi poteza.' };
    }
    if (!ai) {
      return { stateId: member.stateId, action: 'skip', reason: 'Igrač bira nezavisnost ručno.' };
    }
    const optionKey = 'foreign.confederation';
    const mandate = await loadMandateOptionState(member.stateId, optionKey);
    const params = mandate.enabled ? normalizeMandateParams(optionKey, mandate.params) : null;
    const demand = await planRightsDemand({ simulationId, stateId: member.stateId }, member, params);
    if (demand.pendingWindow === 'extraordinary' || (demand.window === 'extraordinary' && demand.action)) {
      return { stateId: member.stateId, action: 'deferred', reason: 'Republika čeka ishod vanrednog zahtjeva.' };
    }
    if ((await loadSecessionMoment(simulationId, confederationStateId, member.stateId)).waiting) {
      return { stateId: member.stateId, action: 'skip', reason: 'Vraćena republika čeka pogodan trenutak.' };
    }
    try {
      await declareIndependence(simulationId, member.stateId);
      return { stateId: member.stateId, action: 'declare_independence', reason: decision.reason };
    } catch (error) {
      return { stateId: member.stateId, action: 'skip', reason: error.message || 'Nezavisnost nije proglašena.' };
    }
  }

  if (decision.action === 'join') {
    if (!ai) {
      return {
        stateId: member.stateId,
        ...(await ensurePlayerJoinPending({
          simulationId, member, war, side, confederationStateId, confederationName, turnNumber, openJoin
        }))
      };
    }
    try {
      await joinWarParticipants(simulationId, war.warId, {
        side,
        participantIds: [member.stateId],
        expectedVersion: undefined
      });
      return { stateId: member.stateId, action: 'join', reason: decision.reason };
    } catch (error) {
      return { stateId: member.stateId, action: 'skip', reason: error.message || 'Ulazak u rat nije uspio.' };
    }
  }

  return { stateId: member.stateId, action: 'skip', reason: 'Nepoznata odluka.' };
}

async function syncWarForConfederation(simulationId, war, confederation, { allowDeclare, turnNumber, openJoin }) {
  const side = sideOf(war, confederation.id);
  if (!side) return [];
  const { warKind, rebelId } = await resolveWarKind(simulationId, war, confederation.id);
  const members = await listConfederationRules(simulationId, confederation.id);
  const results = [];
  for (const member of members) {
    const decision = resolveMemberWarJoin({
      stance: member,
      warKind,
      isRebel: rebelId != null && Number(member.stateId) === Number(rebelId)
    });
    results.push(await applyMemberDecision({
      simulationId,
      member,
      decision,
      war,
      side,
      confederationStateId: confederation.id,
      confederationName: confederation.name,
      turnNumber,
      openJoin,
      allowDeclare
    }));
  }
  return results;
}

// warId: samo taj rat; allowDeclare: false iz executor-a (izbjegava nested tx na declare).
async function syncConfederationMemberWars(simulationId, { warId = null, allowDeclare = true } = {}) {
  const wars = await listActiveWarSides(simulationId);
  const selected = warId == null ? wars : wars.filter((war) => Number(war.warId) === Number(warId));
  if (!selected.length) return { synced: [] };
  const confederations = await listConfederations(simulationId);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const openJoin = await listOpenDecisionsByKind(simulationId, 'join_war');
  const synced = [];
  for (const war of selected) {
    for (const confederation of confederations) {
      if (!sideOf(war, confederation.id)) continue;
      const results = await syncWarForConfederation(simulationId, war, confederation, {
        allowDeclare,
        turnNumber,
        openJoin
      });
      if (results.length) {
        synced.push({ warId: war.warId, confederationStateId: confederation.id, results });
      }
    }
  }
  return { synced };
}

export { syncConfederationMemberWars };
