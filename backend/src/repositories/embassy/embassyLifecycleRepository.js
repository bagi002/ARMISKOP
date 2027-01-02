import { appendCareerEntry } from '../../../../shared/education/index.js';
import { resolveDiplomatEffect } from '../../../../shared/diplomacy/index.js';
import { loadGovernmentWorkStateIds } from '../confederationMembershipRepository.js';
import { areStatesAtWar } from '../diplomacy/diplomacyAccessRepository.js';
import { adjustRelation, applyDiplomacyEvent } from '../diplomacy/relationRepository.js';
import { updateEngineerState } from '../simulationEngineerRepository.js';
import { deleteDiplomat, deleteEmbassy, listDiplomats, listEmbassies, moveEmbassy } from './embassyRepository.js';

// Zivot ambasade u potezu, ratu i ujedinjenju; sve unutar transakcije pozivaoca.
async function releaseDiplomat(simulationId, diplomat, turn, reason) {
  await deleteDiplomat(diplomat.engineer.id);
  await updateEngineerState({
    ...diplomat.engineer,
    factoryId: null,
    workplaceType: null,
    workplaceId: null,
    jobNote: null,
    joinedFactoryTurn: null,
    unemployedSince: turn,
    career: appendCareerEntry(diplomat.engineer.career, { turn, type: 'diplomat_left', text: `Vraćen iz ambasade: ${reason}` })
  });
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: diplomat.stateId, stateBId: diplomat.hostStateId, kind: 'diplomat_recalled',
    note: `${diplomat.engineer.firstName} ${diplomat.engineer.lastName}: ${reason}`
  });
}

async function recallDiplomatsBetween(simulationId, left, right, turn) {
  for (const diplomat of await listDiplomats(simulationId)) {
    const between = (diplomat.stateId === Number(left) && diplomat.hostStateId === Number(right))
      || (diplomat.stateId === Number(right) && diplomat.hostStateId === Number(left));
    if (between) await releaseDiplomat(simulationId, diplomat, turn, 'rat');
  }
}

async function resolveRecallReason(simulationId, diplomat) {
  if (await areStatesAtWar(simulationId, diplomat.stateId, diplomat.hostStateId)) return 'rat';
  const scope = await loadGovernmentWorkStateIds(simulationId, diplomat.stateId);
  return scope.has(diplomat.engineer.workStateId) ? null : 'više ne radi za ovu državu';
}

async function applyEmbassyTurn(simulationId, turn) {
  for (const diplomat of await listDiplomats(simulationId)) {
    const reason = await resolveRecallReason(simulationId, diplomat);
    if (reason) {
      await releaseDiplomat(simulationId, diplomat, turn, reason);
    } else {
      const effect = resolveDiplomatEffect({ ...diplomat, nextTurn: turn });
      await adjustRelation(simulationId, diplomat.stateId, diplomat.hostStateId, effect, turn);
    }
  }
}

// Ujedinjenje: ambasade prelaze na domacina; od dvije za isti par ostaje veca, a ona u samoj sebi se zatvara.
async function mergeEmbassies(simulationId, hostId, absorbedId, turn) {
  const embassies = await listEmbassies(simulationId);
  const diplomats = await listDiplomats(simulationId);
  const close = async (embassy) => {
    for (const diplomat of diplomats.filter((entry) => entry.embassyId === embassy.id)) {
      await releaseDiplomat(simulationId, diplomat, turn, 'ambasada zatvorena ujedinjenjem');
    }
    await deleteEmbassy(embassy.id);
  };
  const mapped = (id) => (id === absorbedId ? hostId : id);
  const kept = new Map();
  for (const embassy of [...embassies].sort((left, right) => right.level - left.level || left.id - right.id)) {
    const key = `${mapped(embassy.stateId)}:${mapped(embassy.hostStateId)}`;
    if (mapped(embassy.stateId) === mapped(embassy.hostStateId) || kept.has(key)) await close(embassy);
    else kept.set(key, embassy);
  }
  for (const embassy of kept.values()) {
    if (embassy.stateId !== absorbedId && embassy.hostStateId !== absorbedId) continue;
    await moveEmbassy(embassy.id, mapped(embassy.stateId), mapped(embassy.hostStateId));
  }
}

export { applyEmbassyTurn, mergeEmbassies, recallDiplomatsBetween, releaseDiplomat, resolveRecallReason };
