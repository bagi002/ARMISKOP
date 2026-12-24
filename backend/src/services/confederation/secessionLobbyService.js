import { LOBBY_RELATION_DELTA, LOBBY_SUPPORT_RELATION, countLobbySupport } from '../../../../shared/confederation/index.js';
import { relationKey } from '../../../../shared/diplomacy/index.js';
import { findRepublicSecessionWar, listLobbyRepublicIds, loadUnWarSupport } from '../../repositories/confederation/secessionLobbyRepository.js';
import { applyDiplomacyEvent, listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';

// Lobiranje republike u ratu za nezavisnost (Issue #322, REQ-SW-847): podrska UN i drugih republika
// skracuje cekanje KF na priznanje (REQ-SW-846); republika svaki potez popravlja odnos sa drugim republikama.

function sideOf(war, stateId) {
  if (war.sides.A.includes(Number(stateId))) return 'A';
  return war.sides.B.includes(Number(stateId)) ? 'B' : null;
}

async function relationLookup(simulationId) {
  const values = new Map((await listRelationRows(simulationId)).map((row) => [relationKey(row.stateAId, row.stateBId), row.value]));
  return (left, right) => values.get(relationKey(left, right)) ?? 0;
}

// Druge republike koje nisu na strani KF u ovom ratu.
async function listLobbyTargets(simulationId, confederationStateId, republicStateId, war) {
  const side = sideOf(war, republicStateId);
  if (!side) return [];
  const opposing = new Set(war.sides[side === 'A' ? 'B' : 'A']);
  return (await listLobbyRepublicIds(simulationId, confederationStateId, republicStateId)).filter((id) => !opposing.has(id));
}

// { total, unMandate, unPeacekeeping, supporterIds }.
async function loadSecessionLobbySupport(simulationId, crisis, war) {
  const side = sideOf(war, crisis.republicStateId);
  if (!side) return { total: 0, unMandate: false, unPeacekeeping: false, supporterIds: [] };
  const targets = await listLobbyTargets(simulationId, crisis.confederationStateId, crisis.republicStateId, war);
  const relationOf = await relationLookup(simulationId);
  const relations = targets.map((id) => relationOf(crisis.republicStateId, id));
  const un = await loadUnWarSupport(simulationId, war.warId, side);
  return {
    ...un,
    supporterIds: targets.filter((id, index) => relations[index] >= LOBBY_SUPPORT_RELATION),
    total: countLobbySupport({ ...un, republicRelations: relations })
  };
}

// Kontekst odluke o miru u ratu za nezavisnost: { duration, lobbySupport }.
async function loadSecessionWarContext(simulationId, crisis, war, turnNumber) {
  const duration = Math.max(0, (Number(turnNumber) || 0) - (Number(war.startTurn) || 0));
  const lobby = await loadSecessionLobbySupport(simulationId, crisis, war);
  return { duration, lobbySupport: lobby.total };
}

// Akcije lobiranja za UN politiku republike; null ako drzava ne ratuje za nezavisnost.
async function planSecessionLobby(world) {
  const found = await findRepublicSecessionWar(world.simulationId, world.stateId);
  if (!found) return null;
  const war = (await listActiveWarSides(world.simulationId)).find((entry) => entry.warId === found.warId);
  if (!war) return null;
  const targets = await listLobbyTargets(world.simulationId, found.confederationStateId, world.stateId, war);
  return {
    warId: found.warId,
    actions: targets.map((targetId) => ({
      type: 'lobby', warId: found.warId, targetId,
      reason: `Lobiranje za priznanje nezavisnosti kod ${world.stateNames?.get(targetId) ?? `države ${targetId}`} (odnos +${LOBBY_RELATION_DELTA})`
    }))
  };
}

// Jednom po potezu za par (ref_key sa potezom).
async function executeSecessionLobby(simulationId, world, action, turnNumber) {
  return applyDiplomacyEvent(simulationId, {
    stateAId: world.stateId, stateBId: action.targetId, kind: 'secession_lobby', relationDelta: LOBBY_RELATION_DELTA,
    note: 'Lobiranje za priznanje nezavisnosti',
    refKey: `secession_lobby:${action.warId}:${world.stateId}:${action.targetId}:${turnNumber}`,
    turn: turnNumber
  });
}

export { executeSecessionLobby, loadSecessionLobbySupport, loadSecessionWarContext, planSecessionLobby };
