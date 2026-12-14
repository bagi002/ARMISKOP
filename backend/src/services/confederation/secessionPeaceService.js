import { resolveSecessionPeace } from '../../../../shared/confederation/index.js';
import { listMemberStateIds } from '../../repositories/confederation/confederationRepublicRepository.js';
import { findCrisisByWarId } from '../../repositories/confederation/independenceCrisisRepository.js';

// Pravilo REQ-SW-763 za jedan rat: vraca (fromId, toId) => { allowed, reason }.
async function loadSecessionPeaceRule(simulationId, war) {
  const crisis = await findCrisisByWarId(simulationId, war.warId);
  const memberIds = crisis ? await listMemberStateIds(simulationId, crisis.confederationStateId) : [];
  return (fromId, toId) => resolveSecessionPeace({ crisis, memberIds, sides: war.sides, fromId, toId });
}

// Clanica KF ne prihvata separatni mir ni kada ga predlozi igrac.
async function isMemberInSecessionWar(simulationId, war, stateId) {
  const crisis = await findCrisisByWarId(simulationId, war.warId);
  if (!crisis) return false;
  return !(await loadSecessionPeaceRule(simulationId, war))(stateId, crisis.republicStateId).allowed;
}

// Ucesnici clanica koji izlaze iz rata kada mir nudi njihova KF: [participantId].
async function listExitingMembers(simulationId, war, from) {
  const crisis = await findCrisisByWarId(simulationId, war.warId);
  if (!crisis || Number(crisis.confederationStateId) !== Number(from.stateId)) return [];
  const members = new Set(await listMemberStateIds(simulationId, crisis.confederationStateId));
  return war.participants.filter((entry) => entry.side === from.side && members.has(Number(entry.stateId))).map((entry) => entry.id);
}

export { listExitingMembers, isMemberInSecessionWar, loadSecessionPeaceRule };
